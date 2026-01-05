# Generated manually on 2026-01-05

import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('metadata', '0052_dialog_matching'),
    ]

    operations = [
        migrations.CreateModel(
            name='TableMatchingConfig',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('name', models.CharField(help_text='Descriptive name for this matching configuration', max_length=255, verbose_name='Configuration Name')),
                ('description', models.TextField(blank=True, help_text='What this matching configuration does', verbose_name='Description')),
                ('min_score_threshold', models.IntegerField(default=70, help_text='Minimum match score (0-100) required for automatic matching', verbose_name='Minimum Score Threshold')),
                ('auto_match_enabled', models.BooleanField(default=True, help_text='Automatically match records when new data arrives', verbose_name='Auto-Match Enabled')),
                ('trigger_on_new_record', models.BooleanField(default=True, help_text='Trigger matching when new record is created in target table', verbose_name='Trigger on New Record')),
                ('trigger_on_update', models.BooleanField(default=False, help_text='Trigger matching when record is updated in target table', verbose_name='Trigger on Update')),
                ('trigger_on_page_refresh', models.BooleanField(default=True, help_text='Trigger matching when user refreshes the page', verbose_name='Trigger on Page Refresh')),
                ('periodic_matching_enabled', models.BooleanField(default=True, help_text='Enable periodic background matching for pending records', verbose_name='Periodic Matching Enabled')),
                ('periodic_interval_minutes', models.IntegerField(default=5, help_text='How often to run periodic matching (in minutes)', verbose_name='Periodic Interval (Minutes)')),
                ('on_multiple_matches', models.CharField(choices=[('best_match', 'Use Best Match (highest score)'), ('manual', 'Mark for Manual Review'), ('skip', 'Skip - Leave Unmatched')], default='best_match', help_text='Action when multiple records match above threshold', max_length=20, verbose_name='On Multiple Matches')),
                ('on_no_match', models.CharField(choices=[('queue', 'Add to Queue (retry later)'), ('skip', 'Skip - Mark as No Match'), ('manual', 'Mark for Manual Review')], default='queue', help_text='Action when no matching record found', max_length=20, verbose_name='On No Match')),
                ('is_active', models.BooleanField(default=True, help_text='Enable/disable this matching configuration', verbose_name='Active')),
                ('total_attempts', models.IntegerField(default=0, verbose_name='Total Match Attempts')),
                ('successful_matches', models.IntegerField(default=0, verbose_name='Successful Matches')),
                ('failed_matches', models.IntegerField(default=0, verbose_name='Failed Matches')),
                ('queued_records', models.IntegerField(default=0, verbose_name='Records in Queue')),
                ('last_execution', models.DateTimeField(blank=True, null=True, verbose_name='Last Execution')),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('target_table', models.ForeignKey(help_text="Table where matched IDs will be written (e.g., 'records')", on_delete=django.db.models.deletion.CASCADE, related_name='target_matching_configs', to='metadata.tablemetadata', verbose_name='Target Table')),
                ('source_tables', models.ManyToManyField(help_text="Tables to match against (e.g., 'shipments', 'orders')", related_name='source_matching_configs', to='metadata.tablemetadata', verbose_name='Source Tables')),
            ],
            options={
                'verbose_name': 'Table Matching Configuration',
                'verbose_name_plural': 'Table Matching Configurations',
                'db_table': 'table_matching_configs',
                'ordering': ['-created_at'],
            },
        ),
        migrations.CreateModel(
            name='TableMatchingRule',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('source_field', models.CharField(help_text='Field from source table', max_length=255, verbose_name='Source Field')),
                ('target_field', models.CharField(help_text='Field from target table to compare', max_length=255, verbose_name='Target Field')),
                ('operator', models.CharField(choices=[('equals', 'Equals (=)'), ('not_equals', 'Not Equals (!=)'), ('greater_than', 'Greater Than (>)'), ('less_than', 'Less Than (<)'), ('greater_equal', 'Greater or Equal (>=)'), ('less_equal', 'Less or Equal (<=)'), ('between', 'Between (min,max)'), ('contains', 'Contains (substring)'), ('starts_with', 'Starts With'), ('ends_with', 'Ends With'), ('regex', 'Regex Match'), ('is_null', 'Is NULL'), ('is_not_null', 'Is Not NULL'), ('time_diff', 'Time Difference (within tolerance)')], help_text='Comparison operator', max_length=20, verbose_name='Operator')),
                ('compare_value', models.CharField(blank=True, help_text="Value to compare against (for some operators like 'between')", max_length=500, verbose_name='Compare Value')),
                ('weight', models.IntegerField(default=1, help_text='Importance of this rule for match scoring (1-10)', verbose_name='Weight')),
                ('is_required', models.BooleanField(default=False, help_text='If true, record MUST match this rule', verbose_name='Required')),
                ('group_id', models.IntegerField(default=0, help_text='Rules with same group_id are grouped together', verbose_name='Group ID')),
                ('group_operator', models.CharField(choices=[('AND', 'AND - All rules must match'), ('OR', 'OR - Any rule must match')], default='AND', help_text='How to combine with other rules in same group', max_length=5, verbose_name='Group Operator')),
                ('apply_transformations', models.BooleanField(default=True, help_text='Apply field transformations before matching (trim, lowercase, etc.)', verbose_name='Apply Transformations')),
                ('transformations', models.JSONField(blank=True, default=list, help_text="List of transformations to apply: ['trim', 'lowercase', 'remove_spaces']", verbose_name='Transformations')),
                ('order', models.IntegerField(default=0, help_text='Execution order (lower numbers execute first)', verbose_name='Order')),
                ('is_active', models.BooleanField(default=True, verbose_name='Active')),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('config', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='rules', to='metadata.tablematchingconfig', verbose_name='Matching Configuration')),
                ('source_table', models.ForeignKey(help_text='Which source table this rule applies to', on_delete=django.db.models.deletion.CASCADE, related_name='matching_rules', to='metadata.tablemetadata', verbose_name='Source Table')),
            ],
            options={
                'verbose_name': 'Table Matching Rule',
                'verbose_name_plural': 'Table Matching Rules',
                'db_table': 'table_matching_rules',
                'ordering': ['config', 'source_table', 'order', 'group_id'],
            },
        ),
        migrations.CreateModel(
            name='TableMatchingLog',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('target_record_id', models.IntegerField(help_text='ID of the record in target table', verbose_name='Target Record ID')),
                ('source_record_id', models.IntegerField(blank=True, help_text='ID of the matched record in source table (null if no match)', null=True, verbose_name='Source Record ID')),
                ('status', models.CharField(choices=[('matched', 'Matched Successfully'), ('no_match', 'No Match Found'), ('multiple_matches', 'Multiple Matches Found'), ('below_threshold', 'Below Score Threshold'), ('queued', 'Added to Queue'), ('manual_review', 'Marked for Manual Review'), ('failed', 'Processing Failed')], max_length=20, verbose_name='Status')),
                ('match_score', models.FloatField(blank=True, help_text='Best match score (0-100)', null=True, verbose_name='Match Score')),
                ('all_candidates', models.JSONField(blank=True, default=list, help_text="List of all candidate matches with scores: [{'id': 123, 'score': 85}, ...]", verbose_name='All Candidates')),
                ('rule_evaluations', models.JSONField(blank=True, default=dict, help_text='Details of which rules matched/failed', verbose_name='Rule Evaluations')),
                ('error_message', models.TextField(blank=True, help_text='Error details if processing failed', verbose_name='Error Message')),
                ('processing_time_ms', models.IntegerField(blank=True, null=True, verbose_name='Processing Time (ms)')),
                ('triggered_by', models.CharField(blank=True, help_text="What triggered this match: 'new_record', 'periodic', 'manual', 'page_refresh'", max_length=50, verbose_name='Triggered By')),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('config', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='logs', to='metadata.tablematchingconfig', verbose_name='Matching Configuration')),
                ('source_table', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='matching_logs', to='metadata.tablemetadata', verbose_name='Source Table')),
            ],
            options={
                'verbose_name': 'Table Matching Log',
                'verbose_name_plural': 'Table Matching Logs',
                'db_table': 'table_matching_logs',
                'ordering': ['-created_at'],
                'indexes': [
                    models.Index(fields=['-created_at'], name='table_match_created_idx'),
                    models.Index(fields=['config', '-created_at'], name='table_match_config_idx'),
                    models.Index(fields=['status'], name='table_match_status_idx'),
                    models.Index(fields=['target_record_id'], name='table_match_target_idx'),
                    models.Index(fields=['source_record_id'], name='table_match_source_idx'),
                ],
            },
        ),
    ]
