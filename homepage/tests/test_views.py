from constance import config
from constance.test import override_config
from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils.html import escapejs

from webservice.models import Category, Layer, Map, MapCategory, MapLayer, Source


@override_settings(ADMIN_IPS=[])
class AdminViewsTest(TestCase):
    @override_config(FEATURE_DISABLE_ADMIN1=True)
    @override_settings(AUTHENTICATION_ENABLE_CREDENTIALS=True, AUTHENTICATION_ENABLE_OIDC=False)
    def test_superuser_can_log_back_into_admin_with_admin1_disabled(self):
        password = 'test-password-for-admin-login'
        superuser = get_user_model().objects.create_superuser(username='admin', password=password)
        admin_url = reverse('homepage:v3_admin')
        login_url = reverse('homepage:v3_login')
        self.client.force_login(superuser)
        self.client.post(reverse('homepage:v3_logout'))

        response = self.client.get(admin_url)
        self.assertRedirects(response, f'{login_url}?next={admin_url}', fetch_redirect_response=False)
        self.assertEqual(self.client.get(reverse('admin:login')).status_code, 404)

        login_page = self.client.get(response.url)
        self.assertTemplateUsed(login_page, 'v3/login.html')
        response = self.client.post(login_url, {
            'username': superuser.username,
            'password': password,
            'next': login_page.context['next'],
        }, follow=True)

        self.assertRedirects(response, admin_url)
        self.assertTemplateUsed(response, 'v3/admin.html')

    @override_config(FEATURE_DISABLE_ADMIN1=True)
    def test_admin_forbids_authenticated_users_without_superuser_rights(self):
        staff_user = get_user_model().objects.create_user(username='staff', is_staff=True)
        self.client.force_login(staff_user)

        response = self.client.get(reverse('homepage:v3_admin'))

        self.assertEqual(response.status_code, 403)

    @override_settings(ADMIN_IPS=['192.0.2.0/24'])
    def test_admin_forbids_requests_from_disallowed_ips_before_login(self):
        response = self.client.get(reverse('homepage:v3_admin'), REMOTE_ADDR='198.51.100.1')

        self.assertEqual(response.status_code, 403)


class HomepageViewsTest(TestCase):
    def setUp(self):
        self.source = Source.objects.create(
            title='Source',
            slug='source',
            url='https://example.com',
        )
        self.main_map, _ = Map.objects.update_or_create(
            is_main=True,
            defaults={
                'title': 'Main Map',
                'slug': 'main-map',
                'published': True,
                'show_in_overview': False,
                'settings': {
                    'position': {
                        'zoom': 7,
                        'center': {
                            'x': 11,
                            'y': 22,
                        },
                    },
                },
            },
        )

    def test_atlas_root_renders_configured_main_map(self):

        response = self.client.get('/atlas/')

        self.assertEqual(response.status_code, 200)
        self.assertTemplateUsed(response, 'v3/map.html')
        self.assertEqual(response.context['data']['map']['slug'], self.main_map.slug)
        self.assertTrue(response.context['data']['map']['is_main'])
        self.assertEqual(response.context['data']['config']['position'], self.main_map.settings['position'])

    def test_v3_uses_configured_layer_visibility_for_map_layers(self):
        private_layer = Layer.objects.create(
            title='Private base layer',
            slug='private-base-layer',
            layer_source=self.source,
            closed_dataset=False,
            login_required=True,
        )
        public_layer = Layer.objects.create(
            title='Public base layer',
            slug='public-base-layer',
            layer_source=self.source,
            closed_dataset=False,
            login_required=False,
        )
        overlay = Layer.objects.create(
            title='Login-required overlay',
            layer_source=self.source,
            closed_dataset=False,
            login_required=True,
        )
        MapLayer.objects.create(map=self.main_map, layer=private_layer, is_base=True, is_visible=True, settings={})
        MapLayer.objects.create(map=self.main_map, layer=public_layer, is_base=True, settings={})
        MapLayer.objects.create(map=self.main_map, layer=overlay, settings={})
        other_map = Map.objects.create(title='Other map', published=True)
        MapLayer.objects.create(map=other_map, layer=overlay, is_base=True, settings={})
        url = '/atlas/@126910.00,505834.00,13z/base=private-base-layer'

        for show_only_accessible, expected_layers in (
            (True, [public_layer]),
            (False, [public_layer, private_layer, overlay]),
        ):
            with self.subTest(show_only_accessible=show_only_accessible):
                with self.settings(SHOW_LAYERS_ONLY_WHEN_ACCESSIBLE=show_only_accessible):
                    response = self.client.get(url)

                self.assertEqual(response.status_code, 200)
                data = response.context['data']
                self.assertCountEqual([layer['id'] for layer in data['layers']], [layer.slug for layer in expected_layers])
                self.assertCountEqual(
                    [layer['layer'] for layer in data['map']['layers']], [layer.pk for layer in expected_layers],
                )

        with self.settings(SHOW_LAYERS_ONLY_WHEN_ACCESSIBLE=False):
            response = self.client.get(f'/atlas/maps/{other_map.slug}')

        self.assertEqual(response.status_code, 200)
        data = response.context['data']
        self.assertEqual(data['map']['slug'], other_map.slug)
        self.assertEqual([layer['layer'] for layer in data['map']['layers']], [overlay.pk])
        self.assertIn(overlay.slug, [layer['id'] for layer in data['layers']])

        self.client.force_login(get_user_model().objects.create_user(username='map-viewer'))
        response = self.client.get(url)
        self.assertEqual(response.status_code, 200)
        data = response.context['data']
        self.assertCountEqual([layer['id'] for layer in data['layers']], [public_layer.slug, private_layer.slug, overlay.slug])
        self.assertCountEqual(
            [layer['layer'] for layer in data['map']['layers']], [public_layer.pk, private_layer.pk, overlay.pk],
        )

    def test_matomo_configuration_is_safely_embedded_in_javascript(self):
        original_url = config.MATOMO_URL
        original_site_id = config.MATOMO_SITE_ID
        malicious_site_id = "1']); alert(1); //"

        try:
            config.MATOMO_URL = 'https://analytics.example.com'
            config.MATOMO_SITE_ID = malicious_site_id

            response = self.client.get('/atlas/')
        finally:
            config.MATOMO_URL = original_url
            config.MATOMO_SITE_ID = original_site_id

        content = response.content.decode()
        self.assertNotIn(malicious_site_id, content)
        self.assertIn(
            f"_paq.push(['setSiteId', '{escapejs(malicious_site_id)}']);",
            content,
        )

    def test_v3_includes_flat_map_layers_and_categories_with_subcategories(self):
        parent_category = Category.objects.create(title='Infrastructure', slug='infrastructure', ordering=30)
        subcategory = Category.objects.create(title='Roads', slug='roads', ordering=20, parent=parent_category)
        direct_layer = Layer.objects.create(
            title='Public lights',
            slug='public-lights',
            layer_name='atlas:public_lights',
            layer_source=self.source,
            layer_type=parent_category,
            closed_dataset=False,
            login_required=False,
        )
        subcategory_layer = Layer.objects.create(
            title='Traffic incidents',
            slug='traffic-incidents',
            layer_name='atlas:traffic_incidents',
            layer_source=self.source,
            layer_type=subcategory,
            closed_dataset=False,
            login_required=False,
        )
        parent_map_category = MapCategory.objects.create(map=self.main_map, category=parent_category, ordering=3)
        subcategory_map_category = MapCategory.objects.create(map=self.main_map, category=subcategory, ordering=1)
        MapLayer.objects.create(
            map=self.main_map,
            layer=direct_layer,
            map_category=parent_map_category,
            ordering=2,
            settings={},
        )
        MapLayer.objects.create(
            map=self.main_map,
            layer=subcategory_layer,
            map_category=subcategory_map_category,
            ordering=1,
            settings={},
        )

        response = self.client.get('/atlas/')

        layer_ids = [layer['id'] for layer in response.context['data']['layers']]
        self.assertIn('public-lights', layer_ids)
        self.assertIn('traffic-incidents', layer_ids)

        map_data = response.context['data']['map']
        self.assertEqual(
            map_data['categories'],
            [
                {
                    'category': subcategory.id,
                    'title': subcategory.title,
                    'ordering': subcategory_map_category.ordering,
                },
                {
                    'category': parent_category.id,
                    'title': parent_category.title,
                    'ordering': parent_map_category.ordering,
                },
            ],
        )
        self.assertEqual([layer['layer'] for layer in map_data['layers']], [subcategory_layer.id, direct_layer.id])

    def test_v3_includes_map_categories_for_frontend_tree_building(self):
        parent_category = Category.objects.create(title='Infrastructure', slug='infrastructure', ordering=30)
        subcategory = Category.objects.create(title='Roads', slug='roads', ordering=20, parent=parent_category)
        subcategory_layer = Layer.objects.create(
            title='Traffic incidents',
            slug='traffic-incidents',
            layer_name='atlas:traffic_incidents',
            layer_source=self.source,
            layer_type=subcategory,
            closed_dataset=False,
            login_required=False,
        )
        subcategory_map_category = MapCategory.objects.create(map=self.main_map, category=subcategory, ordering=1)
        MapLayer.objects.create(
            map=self.main_map,
            layer=subcategory_layer,
            map_category=subcategory_map_category,
            ordering=1,
            settings={},
        )

        response = self.client.get('/atlas/')

        layer_ids = [layer['id'] for layer in response.context['data']['layers']]
        self.assertIn('traffic-incidents', layer_ids)

        map_data = response.context['data']['map']
        self.assertEqual(
            map_data['categories'],
            [{'category': subcategory.id, 'title': subcategory.title, 'ordering': 1}],
        )

    def test_v3_map_layers_include_configured_layers_only(self):
        category = Category.objects.create(title='Infrastructure', slug='infrastructure')
        configured_layer = Layer.objects.create(
            title='Public lights',
            slug='public-lights',
            layer_name='atlas:public_lights',
            layer_source=self.source,
            layer_type=category,
            closed_dataset=False,
            login_required=False,
        )
        unconfigured_layer = Layer.objects.create(
            title='Traffic incidents',
            slug='traffic-incidents',
            layer_name='atlas:traffic_incidents',
            layer_source=self.source,
            layer_type=category,
            closed_dataset=False,
            login_required=False,
        )
        second_configured_layer = Layer.objects.create(
            title='Road works',
            slug='road-works',
            layer_name='atlas:road_works',
            layer_source=self.source,
            layer_type=category,
            closed_dataset=False,
            login_required=False,
        )
        map_category = MapCategory.objects.create(map=self.main_map, category=category, ordering=1)
        MapLayer.objects.create(
            map=self.main_map,
            layer=configured_layer,
            map_category=map_category,
            ordering=1,
            settings={},
        )
        MapLayer.objects.create(
            map=self.main_map,
            layer=second_configured_layer,
            map_category=map_category,
            ordering=2,
            settings={},
        )

        response = self.client.get('/atlas/')

        layer_ids = [layer['id'] for layer in response.context['data']['layers']]
        self.assertIn('public-lights', layer_ids)
        self.assertIn('traffic-incidents', layer_ids)
        self.assertIn('road-works', layer_ids)

        map_layer_ids = [layer['layer'] for layer in response.context['data']['map']['layers']]
        self.assertEqual(map_layer_ids, [configured_layer.id, second_configured_layer.id])
        self.assertNotIn(unconfigured_layer.id, map_layer_ids)
