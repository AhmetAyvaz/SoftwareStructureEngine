"""
Relationship Manager - Database-level relationship operations
Handles creating and removing Foreign Key constraints in actual databases
"""
import logging
from django.db import connections, transaction
from django.db.utils import OperationalError, ProgrammingError
from typing import Tuple, List, Optional

logger = logging.getLogger(__name__)


class RelationshipManager:
    """
    Manages database-level relationship operations.
    Creates and removes Foreign Key constraints in actual company databases.
    """

    def __init__(self):
        self.logger = logger

    def apply_relationship(self, relationship) -> Tuple[bool, str]:
        """
        Apply relationship to actual database by creating FK constraint.

        Args:
            relationship: TableRelationship instance

        Returns:
            Tuple[bool, str]: (success, message)
        """
        try:
            # 1. Pre-flight validation
            is_valid, errors = self.validate_relationship(relationship)
            if not is_valid:
                return False, f"Validation failed: {', '.join(errors)}"

            # 2. Get database connection
            db_alias = relationship.target_table.database_alias or 'default'

            if relationship.relationship_type == 'one_to_many':
                return self._apply_one_to_many(relationship, db_alias)
            elif relationship.relationship_type == 'many_to_many':
                return self._apply_many_to_many(relationship, db_alias)
            else:
                return False, f"Unknown relationship type: {relationship.relationship_type}"

        except Exception as e:
            self.logger.error(f"Error applying relationship {relationship.id}: {str(e)}", exc_info=True)
            return False, f"Error: {str(e)}"

    def remove_relationship(self, relationship) -> Tuple[bool, str]:
        """
        Remove FK constraint from database (keep metadata intact).

        Args:
            relationship: TableRelationship instance

        Returns:
            Tuple[bool, str]: (success, message)
        """
        try:
            if not relationship.is_applied_to_db:
                return False, "Relationship is not applied to database"

            db_alias = relationship.target_table.database_alias or 'default'

            if relationship.relationship_type == 'one_to_many':
                return self._remove_one_to_many(relationship, db_alias)
            elif relationship.relationship_type == 'many_to_many':
                return self._remove_many_to_many(relationship, db_alias)
            else:
                return False, f"Unknown relationship type: {relationship.relationship_type}"

        except Exception as e:
            self.logger.error(f"Error removing relationship {relationship.id}: {str(e)}", exc_info=True)
            return False, f"Error: {str(e)}"

    def validate_relationship(self, relationship) -> Tuple[bool, List[str]]:
        """
        Validate that relationship can be applied to database.

        Args:
            relationship: TableRelationship instance

        Returns:
            Tuple[bool, List[str]]: (is_valid, list_of_errors)
        """
        errors = []

        try:
            # 1. Check database connection
            db_alias = relationship.target_table.database_alias or 'default'
            if db_alias not in connections:
                errors.append(f"Database '{db_alias}' not configured")
                return False, errors

            # 2. Check source table exists
            source_table_name = self._get_actual_table_name(relationship.source_table)
            if not self._table_exists(source_table_name, db_alias):
                errors.append(f"Source table '{source_table_name}' does not exist in database")

            # 3. Check target table exists
            target_table_name = self._get_actual_table_name(relationship.target_table)
            if not self._table_exists(target_table_name, db_alias):
                errors.append(f"Target table '{target_table_name}' does not exist in database")

            # 4. Check source column exists
            if not self._column_exists(source_table_name, relationship.source_column, db_alias):
                errors.append(f"Source column '{relationship.source_column}' does not exist in table '{source_table_name}'")

            # 5. For 1:N, check target column exists or can be created
            if relationship.relationship_type == 'one_to_many':
                target_column_exists = self._column_exists(target_table_name, relationship.target_column, db_alias)

                if target_column_exists:
                    # 6. Check data types match
                    source_type = self._get_column_type(source_table_name, relationship.source_column, db_alias)
                    target_type = self._get_column_type(target_table_name, relationship.target_column, db_alias)

                    if source_type and target_type and not self._types_compatible(source_type, target_type):
                        errors.append(f"Column types don't match: {relationship.source_column} ({source_type}) vs {relationship.target_column} ({target_type})")

                    # 7. Check for orphaned records
                    orphaned_count = self.count_orphaned_records(relationship, db_alias)
                    if orphaned_count > 0:
                        errors.append(f"Found {orphaned_count} orphaned records. Clean data before applying relationship.")

            # 8. Check if constraint already exists (different name)
            if self._has_existing_fk_constraint(relationship, db_alias):
                errors.append("A foreign key constraint already exists for this column")

            return len(errors) == 0, errors

        except Exception as e:
            self.logger.error(f"Error validating relationship: {str(e)}", exc_info=True)
            errors.append(f"Validation error: {str(e)}")
            return False, errors

    def count_orphaned_records(self, relationship, db_alias='default') -> int:
        """
        Count records in target table with invalid FK references.

        Args:
            relationship: TableRelationship instance
            db_alias: Database alias

        Returns:
            int: Number of orphaned records
        """
        try:
            if relationship.relationship_type != 'one_to_many':
                return 0

            source_table = self._get_actual_table_name(relationship.source_table)
            target_table = self._get_actual_table_name(relationship.target_table)
            source_column = relationship.source_column
            target_column = relationship.target_column

            # Check if target column exists
            if not self._column_exists(target_table, target_column, db_alias):
                return 0  # Column doesn't exist yet, so no orphaned records

            # SQL to count orphaned records
            sql = f"""
                SELECT COUNT(*) FROM {target_table}
                WHERE {target_column} IS NOT NULL
                AND {target_column} NOT IN (
                    SELECT {source_column} FROM {source_table}
                )
            """

            with connections[db_alias].cursor() as cursor:
                cursor.execute(sql)
                result = cursor.fetchone()
                return result[0] if result else 0

        except Exception as e:
            self.logger.error(f"Error counting orphaned records: {str(e)}", exc_info=True)
            return 0

    # PRIVATE METHODS - One-to-Many

    def _apply_one_to_many(self, relationship, db_alias) -> Tuple[bool, str]:
        """Apply 1:N relationship by creating FK constraint"""
        try:
            source_table = self._get_actual_table_name(relationship.source_table)
            target_table = self._get_actual_table_name(relationship.target_table)
            source_column = relationship.source_column
            target_column = relationship.target_column

            # 1. Create target column if it doesn't exist
            if not self._column_exists(target_table, target_column, db_alias):
                self._create_foreign_key_column(target_table, target_column, source_table, source_column, db_alias)
                self.logger.info(f"Created column {target_table}.{target_column}")

            # 2. Generate constraint name
            constraint_name = self._generate_constraint_name(relationship)

            # 3. Build ALTER TABLE SQL
            on_delete_clause = self._get_on_delete_clause(relationship.on_delete)

            sql = f"""
                ALTER TABLE {target_table}
                ADD CONSTRAINT {constraint_name}
                FOREIGN KEY ({target_column})
                REFERENCES {source_table}({source_column})
                {on_delete_clause}
            """

            # 4. Execute in transaction
            with transaction.atomic(using=db_alias):
                with connections[db_alias].cursor() as cursor:
                    cursor.execute(sql)

            self.logger.info(f"Applied FK constraint: {target_table}.{target_column} -> {source_table}.{source_column}")
            return True, f"Foreign key constraint created successfully: {target_table}.{target_column} → {source_table}.{source_column} ({relationship.on_delete})"

        except Exception as e:
            self.logger.error(f"Error applying 1:N relationship: {str(e)}", exc_info=True)
            return False, f"Failed to create FK constraint: {str(e)}"

    def _remove_one_to_many(self, relationship, db_alias) -> Tuple[bool, str]:
        """Remove 1:N FK constraint"""
        try:
            target_table = self._get_actual_table_name(relationship.target_table)
            constraint_name = self._generate_constraint_name(relationship)

            sql = f"ALTER TABLE {target_table} DROP CONSTRAINT {constraint_name}"

            with transaction.atomic(using=db_alias):
                with connections[db_alias].cursor() as cursor:
                    cursor.execute(sql)

            self.logger.info(f"Removed FK constraint: {constraint_name}")
            return True, f"Foreign key constraint removed: {constraint_name}"

        except Exception as e:
            self.logger.error(f"Error removing 1:N relationship: {str(e)}", exc_info=True)
            return False, f"Failed to remove FK constraint: {str(e)}"

    # PRIVATE METHODS - Many-to-Many

    def _apply_many_to_many(self, relationship, db_alias) -> Tuple[bool, str]:
        """Apply M:N relationship by creating junction table"""
        try:
            source_table = self._get_actual_table_name(relationship.source_table)
            target_table = self._get_actual_table_name(relationship.target_table)
            junction_table = relationship.junction_table_name
            source_column = relationship.source_column
            target_column = 'id'  # Assume target primary key is 'id'

            # Check if junction table already exists
            if self._table_exists(junction_table, db_alias):
                return False, f"Junction table '{junction_table}' already exists"

            # SQL to create junction table
            sql = f"""
                CREATE TABLE {junction_table} (
                    id SERIAL PRIMARY KEY,
                    {source_table}_id INTEGER NOT NULL,
                    {target_table}_id INTEGER NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY ({source_table}_id) REFERENCES {source_table}({source_column}) ON DELETE CASCADE,
                    FOREIGN KEY ({target_table}_id) REFERENCES {target_table}({target_column}) ON DELETE CASCADE,
                    UNIQUE ({source_table}_id, {target_table}_id)
                )
            """

            with transaction.atomic(using=db_alias):
                with connections[db_alias].cursor() as cursor:
                    cursor.execute(sql)

            self.logger.info(f"Created junction table: {junction_table}")
            return True, f"Junction table created successfully: {junction_table}"

        except Exception as e:
            self.logger.error(f"Error applying M:N relationship: {str(e)}", exc_info=True)
            return False, f"Failed to create junction table: {str(e)}"

    def _remove_many_to_many(self, relationship, db_alias) -> Tuple[bool, str]:
        """Remove M:N relationship by dropping junction table"""
        try:
            junction_table = relationship.junction_table_name

            if not self._table_exists(junction_table, db_alias):
                return False, f"Junction table '{junction_table}' does not exist"

            sql = f"DROP TABLE {junction_table}"

            with transaction.atomic(using=db_alias):
                with connections[db_alias].cursor() as cursor:
                    cursor.execute(sql)

            self.logger.info(f"Dropped junction table: {junction_table}")
            return True, f"Junction table removed: {junction_table}"

        except Exception as e:
            self.logger.error(f"Error removing M:N relationship: {str(e)}", exc_info=True)
            return False, f"Failed to remove junction table: {str(e)}"

    # HELPER METHODS

    def _get_actual_table_name(self, table_metadata):
        """Get the actual database table name (considering parent-child relationships)"""
        if table_metadata.is_child and table_metadata.parent_table:
            return table_metadata.parent_table.table_name
        return table_metadata.table_name

    def _table_exists(self, table_name, db_alias) -> bool:
        """Check if table exists in database"""
        try:
            with connections[db_alias].cursor() as cursor:
                cursor.execute("""
                    SELECT EXISTS (
                        SELECT FROM information_schema.tables
                        WHERE table_schema = 'public'
                        AND table_name = %s
                    )
                """, [table_name])
                result = cursor.fetchone()
                return result[0] if result else False
        except Exception as e:
            self.logger.error(f"Error checking table existence: {str(e)}")
            return False

    def _column_exists(self, table_name, column_name, db_alias) -> bool:
        """Check if column exists in table"""
        try:
            with connections[db_alias].cursor() as cursor:
                cursor.execute("""
                    SELECT EXISTS (
                        SELECT FROM information_schema.columns
                        WHERE table_schema = 'public'
                        AND table_name = %s
                        AND column_name = %s
                    )
                """, [table_name, column_name])
                result = cursor.fetchone()
                return result[0] if result else False
        except Exception as e:
            self.logger.error(f"Error checking column existence: {str(e)}")
            return False

    def _get_column_type(self, table_name, column_name, db_alias) -> Optional[str]:
        """Get column data type"""
        try:
            with connections[db_alias].cursor() as cursor:
                cursor.execute("""
                    SELECT data_type
                    FROM information_schema.columns
                    WHERE table_schema = 'public'
                    AND table_name = %s
                    AND column_name = %s
                """, [table_name, column_name])
                result = cursor.fetchone()
                return result[0] if result else None
        except Exception as e:
            self.logger.error(f"Error getting column type: {str(e)}")
            return None

    def _types_compatible(self, type1, type2) -> bool:
        """Check if two column types are compatible for FK"""
        # Normalize types
        type1 = type1.lower()
        type2 = type2.lower()

        # Integer types
        integer_types = ['integer', 'bigint', 'smallint', 'serial', 'bigserial']
        if type1 in integer_types and type2 in integer_types:
            return True

        # Exact match
        return type1 == type2

    def _create_foreign_key_column(self, table_name, column_name, ref_table, ref_column, db_alias):
        """Create a column for foreign key (if it doesn't exist)"""
        try:
            # Get reference column type
            ref_type = self._get_column_type(ref_table, ref_column, db_alias) or 'INTEGER'

            sql = f"ALTER TABLE {table_name} ADD COLUMN {column_name} {ref_type}"

            with connections[db_alias].cursor() as cursor:
                cursor.execute(sql)

        except Exception as e:
            self.logger.error(f"Error creating FK column: {str(e)}")
            raise

    def _generate_constraint_name(self, relationship) -> str:
        """Generate unique constraint name"""
        source = relationship.source_table.table_name
        target = relationship.target_table.table_name
        column = relationship.target_column

        # PostgreSQL constraint name limit: 63 characters
        constraint_name = f"fk_{target}_{column}_{source}"
        if len(constraint_name) > 63:
            # Truncate if too long
            constraint_name = constraint_name[:63]

        return constraint_name

    def _get_on_delete_clause(self, on_delete) -> str:
        """Get ON DELETE clause for SQL"""
        on_delete_map = {
            'CASCADE': 'ON DELETE CASCADE',
            'SET_NULL': 'ON DELETE SET NULL',
            'PROTECT': 'ON DELETE RESTRICT',  # PostgreSQL uses RESTRICT for PROTECT
            'RESTRICT': 'ON DELETE RESTRICT',
        }
        return on_delete_map.get(on_delete, 'ON DELETE CASCADE')

    def _has_existing_fk_constraint(self, relationship, db_alias) -> bool:
        """Check if FK constraint already exists for this column"""
        try:
            target_table = self._get_actual_table_name(relationship.target_table)
            target_column = relationship.target_column

            with connections[db_alias].cursor() as cursor:
                cursor.execute("""
                    SELECT COUNT(*)
                    FROM information_schema.table_constraints tc
                    JOIN information_schema.key_column_usage kcu
                        ON tc.constraint_name = kcu.constraint_name
                    WHERE tc.table_schema = 'public'
                    AND tc.table_name = %s
                    AND kcu.column_name = %s
                    AND tc.constraint_type = 'FOREIGN KEY'
                """, [target_table, target_column])

                result = cursor.fetchone()
                return result[0] > 0 if result else False

        except Exception as e:
            self.logger.error(f"Error checking existing FK: {str(e)}")
            return False
