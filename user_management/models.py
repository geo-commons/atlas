from django.contrib.auth.models import AbstractUser
from django.db import models
from django_extensions.db.fields import AutoSlugField
from simple_history.models import HistoricalRecords


class AtlasGroup(models.Model):
    AUDITED = True
    ADMIN_URL_TEMPLATE = "/groups/update/{id}"
    history = HistoricalRecords()
    name = models.CharField('Groep', max_length=50)
    external_id = models.CharField(
        'External ID', max_length=255, null=True, blank=True,
        help_text='Het unieke kernmerk van de groep volgens de inlogbron. Alleen invullen als synchronisatie met inlogbron gewenst is.')
    slug = AutoSlugField('Kort kenmerk', null=True, blank=True, unique=True, populate_from='name', editable=True,
                         help_text='Een uniek kort kenmerk voor de groep.', max_length=255)
    created_at = models.DateTimeField('Aangemaakt op', auto_now_add=True, null=True)
    updated_at = models.DateTimeField('Gewijzigd op', auto_now=True, null=True)

    def __str__(self):
        return self.name

    class Meta:
        verbose_name = 'Groep'
        verbose_name_plural = 'Groepen'


class AtlasUser(AbstractUser):
    AUDITED = True
    ADMIN_URL_TEMPLATE = "/users/update/{id}"
    history = HistoricalRecords(excluded_fields=["password"], m2m_fields=("atlas_groups",))
    name = models.CharField(
        'Volledige naam', max_length=255, blank=True, null=True)
    external_id = models.CharField(
        'External ID', max_length=255, editable=False, null=True, blank=True,
        help_text='Het unieke kernmerk van de gebruiker in de inlogbron.'
    )
    updated_at = models.DateTimeField('Gewijzigd op', auto_now=True, null=True)

    atlas_groups = models.ManyToManyField(
        AtlasGroup, blank=True, related_name='atlas_users')

    def __str__(self):
        return self.username
