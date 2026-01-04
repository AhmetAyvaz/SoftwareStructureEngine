# Generated migration for Dialog Matching System

from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('metadata', '0051_integrationconfig_integrationrule_integrationlog'),
    ]

    operations = [
        # Add matching_rules field to DialogMetadata
        migrations.AddField(
            model_name='dialogmetadata',
            name='matching_rules',
            field=models.JSONField(
                null=True,
                blank=True,
                verbose_name='Matching Rules',
                help_text='Rules for matching dialog records with source records'
            ),
        ),

        # Create DialogRecordMatch table
        migrations.CreateModel(
            name='DialogRecordMatch',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),

                # Source (Ana Kayıt)
                ('source_table_name', models.CharField(max_length=100, verbose_name='Source Table')),
                ('source_record_id', models.IntegerField(verbose_name='Source Record ID')),

                # Target (Detay Kayıt)
                ('dialog', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='matches', to='metadata.dialogmetadata')),
                ('target_table_name', models.CharField(max_length=100, verbose_name='Target Table')),
                ('target_record_id', models.IntegerField(verbose_name='Target Record ID')),

                # Matching Info
                ('match_score', models.DecimalField(max_digits=5, decimal_places=2, verbose_name='Match Score')),
                ('match_criteria', models.JSONField(verbose_name='Match Criteria')),
                ('matched_fields', models.JSONField(verbose_name='Matched Fields')),

                # Status
                ('status', models.CharField(
                    max_length=20,
                    choices=[
                        ('matched', 'Matched'),
                        ('pending', 'Pending'),
                        ('failed', 'Failed'),
                        ('manual', 'Manual'),
                    ],
                    default='matched',
                    verbose_name='Status'
                )),
                ('is_primary', models.BooleanField(default=True, verbose_name='Is Primary Match')),

                # Metadata
                ('matched_at', models.DateTimeField(auto_now_add=True, verbose_name='Matched At')),
                ('matched_by', models.CharField(max_length=20, default='auto', verbose_name='Matched By')),
                ('is_valid', models.BooleanField(default=True, verbose_name='Is Valid')),
                ('invalidated_at', models.DateTimeField(null=True, blank=True, verbose_name='Invalidated At')),
                ('invalidation_reason', models.CharField(max_length=255, null=True, blank=True, verbose_name='Invalidation Reason')),

                # Timestamps
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
            ],
            options={
                'db_table': 'dialog_record_matches',
                'verbose_name': 'Dialog Record Match',
                'verbose_name_plural': 'Dialog Record Matches',
                'ordering': ['-matched_at', '-match_score'],
                'indexes': [
                    models.Index(fields=['source_table_name', 'source_record_id'], name='idx_source'),
                    models.Index(fields=['target_table_name', 'target_record_id'], name='idx_target'),
                    models.Index(fields=['dialog', 'is_valid'], name='idx_dialog_valid'),
                    models.Index(fields=['match_score'], name='idx_score'),
                    models.Index(fields=['status', 'matched_at'], name='idx_status_time'),
                ],
            },
        ),

        # Add unique constraint (prevent duplicate matches)
        migrations.AddConstraint(
            model_name='dialogrecordmatch',
            constraint=models.UniqueConstraint(
                fields=['dialog', 'source_record_id', 'target_record_id', 'is_valid'],
                condition=models.Q(is_valid=True),
                name='unique_valid_match'
            ),
        ),
    ]
