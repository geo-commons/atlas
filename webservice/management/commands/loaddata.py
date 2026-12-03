from django.core.management import call_command
from django.core.management.commands.loaddata import Command as DjangoLoadDataCommand

from webservice.audit_events import get_audited_models


class Command(DjangoLoadDataCommand):
    """Load fixtures and create their initial audit history."""

    def handle(self, *fixture_labels, **options):
        output = super().handle(*fixture_labels, **options)
        model_labels = (model._meta.label_lower for model in get_audited_models())
        call_command("populate_history", *model_labels, verbosity=options["verbosity"])
        return output
