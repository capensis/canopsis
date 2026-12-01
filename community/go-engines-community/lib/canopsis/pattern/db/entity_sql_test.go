package db

import (
	"testing"

	"git.canopsis.net/canopsis/canopsis-community/community/go-engines-community/lib/canopsis/pattern"
	"git.canopsis.net/canopsis/canopsis-community/community/go-engines-community/lib/canopsis/types"
)

func TestEntitySQLFieldsMatchEntityGetters(t *testing.T) {
	entity := &types.Entity{}

	for name, field := range entitySQLFields {
		t.Run(name, func(t *testing.T) {
			var condition pattern.Condition
			switch field.kind {
			case entitySQLFieldTypeString:
				if _, ok := entity.GetStringField(name); !ok {
					t.Fatalf("%q is not a string entity field", name)
				}
				if _, ok := entity.GetIntField(name); ok {
					t.Fatalf("%q is also an int entity field", name)
				}
				condition = pattern.NewStringCondition(pattern.ConditionEqual, "test")
			case entitySQLFieldTypeInt:
				if _, ok := entity.GetIntField(name); !ok {
					t.Fatalf("%q is not an int entity field", name)
				}
				if _, ok := entity.GetStringField(name); ok {
					t.Fatalf("%q is also a string entity field", name)
				}
				condition = pattern.NewIntCondition(pattern.ConditionEqual, 3)
			default:
				t.Fatalf("unexpected SQL field type %d for %q", field.kind, name)
			}

			p := pattern.Entity{{{
				Field:     name,
				Condition: condition,
			}}}
			query, err := EntityPatternToSql(p, "e")
			if err != nil {
				t.Fatalf("failed to translate SQL field: %v", err)
			}

			expectedValue := "'test'"
			if field.kind == entitySQLFieldTypeInt {
				expectedValue = "3"
			}
			expected := "(e." + field.column + " = " + expectedValue + ")"
			if query != expected {
				t.Fatalf("expected %q but got %q", expected, query)
			}
		})
	}
}
