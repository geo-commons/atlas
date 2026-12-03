from django.core.management import call_command
from django.db import migrations


AUDITED_MODELS = (
    "authz.authorization",
    "table.table",
    "table.tabletotable",
    "table.layertotable",
    "tables.table",
    "user_management.atlasgroup",
    "user_management.atlasuser",
    "webservice.category",
    "webservice.source",
    "webservice.metadataset",
    "webservice.layer",
    "webservice.map",
    "webservice.mapcategory",
    "webservice.maplayer",
    "webservice.viewer",
)


def populate_audit_history(apps, schema_editor):
    """Add history for data already in the database before demo data is loaded."""
    call_command("populate_history", *AUDITED_MODELS, verbosity=0)


class Migration(migrations.Migration):
    dependencies = [
        ("authz", "0014_historicalauthorization_and_more"),
        ("table", "0011_historicallayertotable_historicaltable_and_more"),
        ("tables", "0022_historicaltable"),
        ("user_management", "0015_historicalatlasgroup_historicalatlasuser_and_more"),
        ("webservice", "0167_create_audit_history_models"),
    ]

    operations = [
        migrations.RunPython(populate_audit_history, migrations.RunPython.noop),
    ]
