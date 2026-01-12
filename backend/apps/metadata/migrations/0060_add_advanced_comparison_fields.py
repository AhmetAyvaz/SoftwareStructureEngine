# Generated manually for advanced comparison fields
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('metadata', '0059_trigger_system'),
    ]

    operations = [
        # Add comparison_type choices to OPERATOR_CHOICES
        migrations.AlterField(
            model_name='triggercondition',
            name='operator',
            field=models.CharField(
                blank=True,
                choices=[
                    ('equals', 'Eşittir (=)'),
                    ('not_equals', 'Eşit Değil (!=)'),
                    ('greater_than', 'Büyüktür (>)'),
                    ('less_than', 'Küçüktür (<)'),
                    ('greater_equal', 'Büyük veya Eşit (>=)'),
                    ('less_equal', 'Küçük veya Eşit (<=)'),
                    ('between', 'Arasında (Between)'),
                    ('contains', 'İçerir'),
                    ('not_contains', 'İçermez'),
                    ('starts_with', 'İle Başlar'),
                    ('ends_with', 'İle Biter'),
                    ('in_list', 'Listede Var'),
                    ('not_in_list', 'Listede Yok'),
                    ('is_null', 'Boş'),
                    ('is_not_null', 'Dolu'),
                ],
                max_length=20,
                null=True,
                verbose_name='Operatör'
            ),
        ),
        # Add comparison_type field
        migrations.AddField(
            model_name='triggercondition',
            name='comparison_type',
            field=models.CharField(
                blank=True,
                choices=[
                    ('static_value', 'Sabit Değer'),
                    ('table_column', 'Tablo Kolonu'),
                    ('payload_field', 'Payload Alanı'),
                ],
                help_text='Karşılaştırma değeri nereden gelecek?',
                max_length=20,
                null=True,
                verbose_name='Karşılaştırma Tipi'
            ),
        ),
        # Add comparison_table field
        migrations.AddField(
            model_name='triggercondition',
            name='comparison_table',
            field=models.ForeignKey(
                blank=True,
                help_text='Karşılaştırma için kullanılacak tablo',
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name='comparison_conditions',
                to='metadata.tablemetadata',
                verbose_name='Karşılaştırma Tablosu'
            ),
        ),
        # Add comparison_column field
        migrations.AddField(
            model_name='triggercondition',
            name='comparison_column',
            field=models.CharField(
                blank=True,
                help_text='Karşılaştırma için kullanılacak kolon',
                max_length=100,
                null=True,
                verbose_name='Karşılaştırma Kolonu'
            ),
        ),
        # Add comparison_payload_field field
        migrations.AddField(
            model_name='triggercondition',
            name='comparison_payload_field',
            field=models.CharField(
                blank=True,
                help_text='Karşılaştırma için kullanılacak payload alanı',
                max_length=200,
                null=True,
                verbose_name='Karşılaştırma Payload Alanı'
            ),
        ),
        # Add comparison_type_max field (for between)
        migrations.AddField(
            model_name='triggercondition',
            name='comparison_type_max',
            field=models.CharField(
                blank=True,
                choices=[
                    ('static_value', 'Sabit Değer'),
                    ('table_column', 'Tablo Kolonu'),
                    ('payload_field', 'Payload Alanı'),
                ],
                help_text='Between için max değer nereden gelecek?',
                max_length=20,
                null=True,
                verbose_name='Max Karşılaştırma Tipi'
            ),
        ),
        # Add comparison_value_max field
        migrations.AddField(
            model_name='triggercondition',
            name='comparison_value_max',
            field=models.TextField(
                blank=True,
                help_text='Between için max sabit değer',
                null=True,
                verbose_name='Max Karşılaştırma Değeri'
            ),
        ),
        # Add comparison_table_max field
        migrations.AddField(
            model_name='triggercondition',
            name='comparison_table_max',
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name='comparison_conditions_max',
                to='metadata.tablemetadata',
                verbose_name='Max Karşılaştırma Tablosu'
            ),
        ),
        # Add comparison_column_max field
        migrations.AddField(
            model_name='triggercondition',
            name='comparison_column_max',
            field=models.CharField(
                blank=True,
                help_text='Between için max kolon',
                max_length=100,
                null=True,
                verbose_name='Max Karşılaştırma Kolonu'
            ),
        ),
        # Add comparison_payload_field_max field
        migrations.AddField(
            model_name='triggercondition',
            name='comparison_payload_field_max',
            field=models.CharField(
                blank=True,
                help_text='Between için max payload alanı',
                max_length=200,
                null=True,
                verbose_name='Max Karşılaştırma Payload Alanı'
            ),
        ),
    ]
