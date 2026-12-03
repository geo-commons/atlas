from django.db import models
from django_extensions.db.fields import AutoSlugField
from simple_history.models import HistoricalRecords

from webservice.models import Source


class TableManager(models.Manager):
    def for_request(self, request, qs=None):
        qs = qs or self.get_queryset()

        if request.user.is_anonymous:
            qs = qs.filter(login_required=False)

        return qs

    def ids_for_request(self, request):
        cached_ids = getattr(request, '_authorized_table_ids_cache', None)
        if cached_ids is None:
            cached_ids = set(self.for_request(request).values_list('id', flat=True))
            request._authorized_table_ids_cache = cached_ids

        return cached_ids


class Table(models.Model):
    AUDITED = True
    ADMIN_URL_TEMPLATE = "/tables/update/{id}"
    history = HistoricalRecords()
    METHOD_GET = 'GET'
    METHOD_POST = 'POST'

    METHOD_TYPES = [
        (METHOD_GET, 'GET'),
        (METHOD_POST, 'POST'),
    ]

    objects = models.Manager()
    authorized = TableManager()

    title = models.CharField('Naam', max_length=128,
                             help_text="De naam van de tabel")
    slug = AutoSlugField('Kort kenmerk', null=True, default=None, blank=False, unique=True, populate_from='title',
                         overwrite_on_add=False, editable=True,
                         help_text='Een uniek kort kenmerk voor de tabel in Atlas. Gebruik alleen kleine letters, cijfers en afbreekstreepjes.',
                         max_length=255)
    source = models.ForeignKey(Source, on_delete=models.PROTECT, related_name="tables")
    source_type = models.CharField('Brontype', choices=Source.SOURCE_TYPES, default=Source.SOURCE_OWS)
    fields = models.JSONField(default=list)

    # rest tables
    list_endpoint = models.CharField('List endpoint', max_length=1024, null=True,
                                     blank=True, )
    detail_endpoint = models.CharField('Detail endpoint', max_length=1024, null=True,
                                       blank=True, )
    method = models.CharField('Methode', choices=METHOD_TYPES, max_length=20, default=METHOD_GET)
    request_body = models.JSONField('Request body (voor POST)', default=dict)
    list_property = models.CharField('Veldnaam van lijst',
                                  max_length=255, blank=True, null=True)
    detail_property = models.CharField('Veldnaam van detailweergave',
                                       max_length=255, blank=True, null=True)
    page_param = models.CharField('URL parameter voor pagina',
                                      max_length=255, blank=True, null=True)
    start_page_index = models.IntegerField('Startindex pagina', default=0,
                                           help_text='De index waarop de paginering start. Standaard is 0.')
    items_per_page_param = models.CharField('URL parameter voor items per pagina',
                                                max_length=255, blank=True, null=True)
    total_items_page_property = models.CharField('Veldnaam van totaal aantal items',
                                                  max_length=255, blank=True, null=True)
    list_error_property = models.CharField('Veldnaam van foutmelding in lijstweergave', max_length=255, blank=True, null=True)
    detail_error_property = models.CharField('Veldnaam van foutmelding detailweergave', max_length=255, blank=True, null=True)
    template_fields = models.JSONField('Templatevelden', default=dict)
    list_template_fields = models.JSONField('Templatevelden voor lijstweergave', default=dict)

    # ows tables
    layer_name = models.CharField(
        'Laagnaam', max_length=128, null=True, help_text='De naam van de laag op de geoserver.')
    list_cql_filters = models.JSONField(default=dict)
    detail_cql_filters = models.JSONField(default=dict)

    # Display properties for columns
    list_display_properties = models.JSONField('Kolommen voor lijstweergave', default=list,
                                               help_text='Lijst van kolomnamen die getoond worden in de lijstweergave')
    detail_display_properties = models.JSONField('Kolommen voor detailweergave', default=list,
                                                 help_text='Lijst van kolomnamen die getoond worden in de detailweergave')
    friendly_fields = models.JSONField(
        'Vriendelijke veldnamen', default=dict, help_text='Maak veldnamen vriendelijk', blank=True, null=True)
    
    # Portal
    show_in_portal = models.BooleanField('Toon in portal', default=False)
    friendly_search_fields = models.JSONField(
        'Vriendelijke zoekingangen', default=dict, help_text='Vriendelijke zoekingangen', blank=True, null=True)
    
    # General
    disable_detail_view = models.BooleanField(
        'Detailweergave uitschakelen', default=False,
        help_text='Schakel de detailweergave uit voor deze tabel'
    )
    
    # Access
    login_required = models.BooleanField(
        'Vereis inlog voor deze tabel', default=False,
        help_text='De tabel is alleen zichtbaar voor ingelogde gebruikers, ook als deze gekoppeld is aan andere tabellen.')

    created_at = models.DateTimeField('Aangemaakt op', auto_now_add=True, null=True)
    updated_at = models.DateTimeField('Gewijzigd op', auto_now=True, null=True)

    tables = models.ManyToManyField(
        'self',
        through='TableToTable',
        symmetrical=False,
        related_name='related_tables'
    )

    layers = models.ManyToManyField(
        'webservice.Layer',
        through='LayerToTable',
        related_name='related_tables'
    )

    class Meta:
        verbose_name = 'Tabel'
        verbose_name_plural = 'Tabellen'
        ordering = ['title']

    def __str__(self):
        return f"{self.title}"

    def to_dict(self, from_layer=None, request=None, field_mapping=None, related_table_title=None, field_mapping_resolved=False):
        related_table_relations = list(self.outgoing_table_relations.all())
        if request is not None:
            authorized_table_ids = Table.authorized.ids_for_request(request)
            related_table_relations = [
                relation for relation in related_table_relations if relation.to_table_id in authorized_table_ids
            ]
        
        data = {
            'id': self.pk,
            'title': self.title,
            'slug': self.slug,
            'source': self.source.to_dict(),
            'source_type': self.source_type,
            'fields': self.fields,
            'list_endpoint': self.list_endpoint,
            'detail_endpoint': self.detail_endpoint,
            'method': self.method,
            'request_body': self.request_body,
            'list_property': self.list_property,
            'detail_property': self.detail_property,
            'page_param': self.page_param,
            'start_page_index': self.start_page_index,
            'items_per_page_param': self.items_per_page_param,
            'total_items_page_property': self.total_items_page_property,
            'list_error_property': self.list_error_property,
            'detail_error_property': self.detail_error_property,
            'layer_name': self.layer_name,
            'list_cql_filters': self.list_cql_filters,
            'detail_cql_filters': self.detail_cql_filters,
            'list_display_properties': self.list_display_properties,
            'detail_display_properties': self.detail_display_properties,
            'friendly_fields': self.friendly_fields,
            'template_fields': self.template_fields,
            'list_template_fields': self.list_template_fields,
            'related_tables': [
                relation.to_table.simple_to_dict(
                    from_table=self,
                    field_mapping=relation.field_mapping,
                    related_table_title=relation.related_table_title,
                    field_mapping_resolved=True,
                )
                for relation in related_table_relations
            ],
            'show_in_portal': self.show_in_portal,
            'friendly_search_fields': self.friendly_search_fields,
            'disable_detail_view': self.disable_detail_view,
            'login_required': self.login_required,
        }

        if from_layer:
            if field_mapping_resolved:
                data['field_mapping'] = field_mapping
                data['related_table_title'] = related_table_title
            else:
                try:
                    layer_to_table = LayerToTable.objects.get(from_layer=from_layer, to_table=self)
                    data['field_mapping'] = layer_to_table.field_mapping
                    data['related_table_title'] = layer_to_table.related_table_title
                except LayerToTable.DoesNotExist:
                    data['field_mapping'] = None
                    data['related_table_title'] = None
                    
        return data

    def simple_to_dict(self, from_table=None, field_mapping=None, related_table_title=None, field_mapping_resolved=False):
        """
        A simpler version without related tables to prevent loops.
        """
        data = {'to_table': {
            'id': self.pk,
            'title': self.title,
            'slug': self.slug,
            'source': self.source.to_dict(),
            'source_type': self.source_type,
            'fields': self.fields,
            'list_endpoint': self.list_endpoint,
            'detail_endpoint': self.detail_endpoint,
            'method': self.method,
            'request_body': self.request_body,
            'list_property': self.list_property,
            'detail_property': self.detail_property,
            'page_param': self.page_param,
            'start_page_index': self.start_page_index,
            'items_per_page_param': self.items_per_page_param,
            'total_items_page_property': self.total_items_page_property,
            'list_error_property': self.list_error_property,
            'detail_error_property': self.detail_error_property,
            'layer_name': self.layer_name,
            'list_cql_filters': self.list_cql_filters,
            'detail_cql_filters': self.detail_cql_filters,
            'list_display_properties': self.list_display_properties,
            'detail_display_properties': self.detail_display_properties,
            'friendly_fields': self.friendly_fields,
            'template_fields': self.template_fields,
            'list_template_fields': self.list_template_fields,
            'disable_detail_view': self.disable_detail_view,
        }}

        if from_table:
            if field_mapping_resolved:
                data['field_mapping'] = field_mapping
                data['related_table_title'] = related_table_title
            else:
                try:
                    table_to_table = TableToTable.objects.get(from_table=from_table, to_table=self)
                    data['field_mapping'] = table_to_table.field_mapping
                    data['related_table_title'] = table_to_table.related_table_title
                except TableToTable.DoesNotExist:
                    data['field_mapping'] = None
                    data['related_table_title'] = None
                    
        return data


class TableToTable(models.Model):
    AUDITED = True
    history = HistoricalRecords()
    from_table = models.ForeignKey('Table', related_name='outgoing_table_relations', on_delete=models.PROTECT)
    to_table = models.ForeignKey('Table', related_name='incoming_table_relations', on_delete=models.PROTECT)
    field_mapping = models.JSONField('Mapping van kolomnamen')
    related_table_title = models.CharField('Titel van gerelateerde tabel', max_length=255, blank=True, null=True)
    ordering = models.PositiveIntegerField('Volgorde', default=0)

    class Meta:
        unique_together = ('from_table', 'to_table')
        ordering = ['ordering', 'id']


class LayerToTable(models.Model):
    AUDITED = True
    history = HistoricalRecords()
    from_layer = models.ForeignKey('webservice.Layer', related_name='layer_table_relations', on_delete=models.PROTECT)
    to_table = models.ForeignKey('Table', related_name='layer_table_relations', on_delete=models.PROTECT)
    field_mapping = models.JSONField('Mapping van kolomnamen')
    related_table_title = models.CharField('Titel van gerelateerde tabel', max_length=255, blank=True, null=True)
    ordering = models.PositiveIntegerField('Volgorde', default=0)
    
    '''
        from = adres
        to = ligplaats

        mapping = {
            ligplaatsnummer: ligplaatsnummer2,

        }
        '''

    class Meta:
        unique_together = ('from_layer', 'to_table')
        ordering = ['ordering', 'id']
