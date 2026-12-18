from django.contrib.auth import get_user_model
from django.test import override_settings
from rest_framework.test import APITestCase

from webservice.models import Category, Layer, Map, MapCategory, MapLayer, Source


class MapViewSetTest(APITestCase):
    def setUp(self):
        self.admin_user = get_user_model().objects.create_superuser(
            username='admin',
            email='admin@example.com',
            password='password123',
        )
        self.client.force_authenticate(self.admin_user)
        self.source = Source.objects.create(
            title='Source',
            slug='source',
            url='https://example.com',
        )

    def test_delete_detail_rejects_main_map(self):
        main_map, _ = Map.objects.update_or_create(
            is_main=True,
            defaults={
                'title': 'Current Main',
                'slug': 'current-main',
                'published': True,
                'show_in_overview': False,
            },
        )

        response = self.client.delete(f'/atlas/api/v1/maps/{main_map.id}/')

        self.assertEqual(response.status_code, 400)
        self.assertTrue(Map.objects.filter(id=main_map.id).exists())

    def test_delete_bulk_rejects_main_map(self):
        main_map, _ = Map.objects.update_or_create(
            is_main=True,
            defaults={
                'title': 'Current Main',
                'slug': 'current-main',
                'published': True,
                'show_in_overview': False,
            },
        )
        other_map = Map.objects.create(title='Other', slug='other-map')

        response = self.client.post(
            '/atlas/api/v1/maps/delete/',
            {'ids': [main_map.id, other_map.id]},
            format='json',
        )

        self.assertEqual(response.status_code, 400)
        self.assertTrue(Map.objects.filter(id=main_map.id).exists())
        self.assertTrue(Map.objects.filter(id=other_map.id).exists())

    def test_list_can_filter_out_main_map(self):
        main_map, _ = Map.objects.update_or_create(
            is_main=True,
            defaults={
                'title': 'Current Main',
                'slug': 'current-main',
                'published': True,
                'show_in_overview': False,
            },
        )
        other_map = Map.objects.create(title='Other', slug='other-map')

        response = self.client.get('/atlas/api/v1/maps/?is_main=False')

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['count'], 1)
        self.assertEqual(response.data['results'][0]['id'], other_map.id)
        self.assertNotIn(main_map.id, [result['id'] for result in response.data['results']])

    def test_list_can_filter_only_main_map(self):
        main_map, _ = Map.objects.update_or_create(
            is_main=True,
            defaults={
                'title': 'Current Main',
                'slug': 'current-main',
                'published': True,
                'show_in_overview': False,
            },
        )
        Map.objects.create(title='Other', slug='other-map')

        response = self.client.get('/atlas/api/v1/maps/?is_main=True')

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['count'], 1)
        self.assertEqual(response.data['results'][0]['id'], main_map.id)

    @override_settings(SHOW_LAYERS_ONLY_WHEN_ACCESSIBLE=False)
    def test_map_reads_hide_login_required_base_layer_from_anonymous_visitors(self):
        map_instance = Map.objects.create(title='Published map', slug='published-map', published=True)
        private_layer = Layer.objects.create(
            title='Private base layer', layer_source=self.source, login_required=True, closed_dataset=False,
        )
        MapLayer.objects.create(map=map_instance, layer=private_layer, is_base=True, is_visible=True, settings={})

        for user, expected_layer_ids in ((None, []), (self.admin_user, [private_layer.pk])):
            with self.subTest(user=user):
                self.client.force_authenticate(user)

                detail = self.client.get(f'/atlas/api/v1/maps/{map_instance.pk}/')
                self.assertEqual(detail.status_code, 200)
                self.assertEqual([layer['layer'] for layer in detail.data['layers']], expected_layer_ids)

                response = self.client.get('/atlas/api/v1/maps/?is_main=False')
                self.assertEqual(response.status_code, 200)
                map_data = next(result for result in response.data['results'] if result['id'] == map_instance.pk)
                self.assertEqual([layer['layer'] for layer in map_data['layers']], expected_layer_ids)

    def test_duplicate_copies_map_with_categories_and_layers(self):
        category = Category.objects.create(
            title='Category',
            slug='category',
            ordering=1,
        )
        layer = Layer.objects.create(
            title='Layer',
            slug='layer',
            layer_source=self.source,
            layer_type=category,
        )
        map_instance, _ = Map.objects.update_or_create(
            is_main=True,
            defaults={
                'title': 'Original Map',
                'slug': 'original-map',
                'features': {'search': True},
                'settings': {'position': {'zoom': 8}},
            },
        )
        map_instance.map_layers.all().delete()
        map_instance.map_categories.all().delete()
        map_category = MapCategory.objects.create(
            map=map_instance,
            category=category,
            title='Map category',
            ordering=3,
        )
        MapLayer.objects.create(
            map=map_instance,
            layer=layer,
            map_category=map_category,
            settings={'opacity': 0.7},
            ordering=5,
        )

        response = self.client.post(
            '/atlas/api/v1/maps/duplicate/',
            {'ids': [map_instance.id]},
            format='json',
        )

        self.assertEqual(response.status_code, 201)

        duplicated_map = Map.objects.get(title='Original Map (2)')
        self.assertEqual(duplicated_map.slug, 'original-map-2')
        self.assertFalse(duplicated_map.is_main)
        self.assertEqual(duplicated_map.features, {'search': True})
        self.assertEqual(duplicated_map.settings, {'position': {'zoom': 8}})

        duplicated_category = duplicated_map.map_categories.get(category=category)
        self.assertEqual(duplicated_category.title, 'Map category')
        self.assertEqual(duplicated_category.ordering, 3)

        duplicated_layer = duplicated_map.map_layers.get(layer=layer)
        self.assertEqual(duplicated_layer.settings, {'opacity': 0.7})
        self.assertEqual(duplicated_layer.ordering, 5)
        self.assertEqual(duplicated_layer.map_category, duplicated_category)
        self.assertNotEqual(duplicated_layer.map_category, map_category)
