"use client";

import {
  useCallback,
  useDeferredValue,
  useMemo,
  useReducer,
  useRef,
  useState,
  useTransition,
} from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import {
  bulkDeleteAccounts,
  createAccount,
  deleteAccount,
  updateSegments,
  updateInstagram,
  updateNotes,
  updatePersonName,
  updateWhatsapp,
} from "@/app/actions";
import {
  addContactColumn,
  removeContactColumn,
  updateContactColumn,
  updateCustomValue,
} from "@/app/columns-actions";
import {
  AddColumnButton,
  ColumnHeaderMenu,
} from "@/components/data-table/column-header-menu";
import { buildContactColumns } from "@/components/contact-columns";
import { AddAccountDialog } from "@/components/add-account-dialog";
import {
  DataTableGrid,
  DataTableShell,
  SelectionBar,
  useColumnWidths,
  useDebouncedValue,
  useRowSelection,
  type DataTableColumn,
  type Sort,
} from "@/components/data-table/data-table";
import {
  FilterButton,
  FilterChips,
} from "@/components/data-table/filters/filter-bar";
import { useTableFilters } from "@/components/data-table/filters/use-table-filters";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { ContactDialog } from "@/components/contact-dialog";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { applyFilters } from "@/lib/filters/engine";
import { compareForSort } from "@/lib/filters/compare";
import { buildContactFields } from "@/lib/filters/contact-fields";
import type { FilterCondition, FilterField } from "@/lib/filters/types";
import type {
  ColumnDef,
  Contact,
  FieldValue,
  FollowUp,
} from "@/lib/types";

const COLUMN_WIDTHS_KEY = "crm.columnWidths.v3";

const getContactId = (c: Contact) => c.id;
const getContactLabel = (c: Contact) =>
  c.person_name || c.instagram || "contacto";

// Deferred filtering lives in its own hook so it can be called from small
// leaf components (the results count, the table+pagination) instead of the
// component that owns the search <Input>. Colocating useDeferredValue with
// the input would make every keystroke's low-priority re-render regenerate
// the *whole* toolbar/table/dialogs tree together with the input itself,
// which is what caused the typing lag — see
// https://react.dev/reference/react/useDeferredValue#deferring-re-rendering-for-a-part-of-the-ui
//
// That alone wasn't enough, though: profiling showed the table's re-render
// (50 rows of Radix-based pickers/editable cells) costs 60-130ms on its own,
// which is too much for React's scheduler to hide even as a "background"
// render — it still shows up as a dropped frame on every keystroke. So the
// search value is also debounced: while typing continuously, the expensive
// filter/re-render only runs once, ~200ms after the user pauses, instead of
// once per character.
function useFilteredAccounts(
  rows: Contact[],
  search: string,
  conditions: FilterCondition[],
  fields: FilterField<Contact>[],
) {
  const debouncedSearch = useDebouncedValue(search, 200);
  const deferredSearch = useDeferredValue(debouncedSearch);
  const deferredConditions = useDeferredValue(conditions);
  const isStale =
    debouncedSearch !== search ||
    deferredSearch !== debouncedSearch ||
    deferredConditions !== conditions;

  // Precomputed once per data change, not per keystroke: avoids re-running
  // toLowerCase() over every row's fields on every debounced search update.
  const searchIndex = useMemo(() => {
    const index = new Map<string, string>();
    for (const r of rows) {
      const custom = Object.values(r.custom ?? {}).filter(
        (v) => v !== null && v !== undefined && v !== "",
      );
      index.set(
        r.id,
        `${r.person_name ?? ""} ${r.instagram ?? ""} ${r.whatsapp ?? ""} ${(r.segments ?? []).join(" ")} ${r.notes ?? ""} ${custom.join(" ")}`.toLowerCase(),
      );
    }
    return index;
  }, [rows]);

  const filtered = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    const searched = q
      ? rows.filter((r) => (searchIndex.get(r.id) ?? "").includes(q))
      : rows;
    return applyFilters(searched, deferredConditions, fields);
  }, [rows, searchIndex, deferredSearch, deferredConditions, fields]);

  return { filtered, isStale, deferredConditions };
}

// Sibling of the search <Input>, not a descendant of it: this owns its own
// useDeferredValue (via useFilteredAccounts) so the count badge never drags
// the input's render along with it.
function AccountsResultsCount({
  rows,
  search,
  conditions,
  fields,
}: {
  rows: Contact[];
  search: string;
  conditions: FilterCondition[];
  fields: FilterField<Contact>[];
}) {
  const { filtered } = useFilteredAccounts(rows, search, conditions, fields);
  return (
    <span className="text-muted-foreground text-sm whitespace-nowrap">
      {filtered.length} cuenta{filtered.length === 1 ? "" : "s"}
    </span>
  );
}

// Same reasoning as AccountsResultsCount: the table + pagination footer are
// the expensive part, so they get their own useDeferredValue instead of
// sharing AccountsTable's render with the search <Input>.
function AccountsResultsSection({
  rows,
  columns,
  search,
  conditions,
  fields,
  sort,
  toggleSort,
  scrollResetKey,
  hasActiveFilters,
  onClearFilters,
  selectedIds,
  setSelectedIds,
  tableWrapperRef,
}: {
  rows: Contact[];
  columns: DataTableColumn<Contact>[];
  search: string;
  conditions: FilterCondition[];
  fields: FilterField<Contact>[];
  sort: Sort | null;
  toggleSort: (key: string) => void;
  scrollResetKey: number;
  hasActiveFilters: boolean;
  onClearFilters: () => void;
  selectedIds: Set<string>;
  setSelectedIds: React.Dispatch<React.SetStateAction<Set<string>>>;
  tableWrapperRef: React.RefObject<HTMLDivElement | null>;
}) {
  const { filtered, isStale } = useFilteredAccounts(
    rows,
    search,
    conditions,
    fields,
  );

  const sorted = useMemo(() => {
    if (!sort) return filtered;
    // Sort keys are the same ids as the filter fields (column key, or
    // "c:<key>" for custom columns), so values are compared by their type.
    const field = fields.find((f) => f.id === sort.key);
    if (!field) return filtered;
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) =>
      compareForSort(field.get(a) ?? null, field.get(b) ?? null, dir),
    );
  }, [filtered, sort, fields]);

  const rowIds = useMemo(() => sorted.map(getContactId), [sorted]);
  const { toggleRow, toggleAll } = useRowSelection(setSelectedIds, rowIds);

  return (
    <>
      <DataTableGrid
        columns={columns}
        rows={sorted}
        scrollResetKey={scrollResetKey}
        getRowId={getContactId}
        getRowLabel={getContactLabel}
        sort={sort}
        onSort={toggleSort}
        selectedIds={selectedIds}
        onToggleRow={toggleRow}
        onToggleAll={toggleAll}
        emptyMessage="Sin resultados."
        hasActiveFilters={hasActiveFilters}
        onClearFilters={onClearFilters}
        wrapperRef={tableWrapperRef}
        stale={isStale}
      />
    </>
  );
}

export function AccountsTable({
  initialData,
  initialFollowUpDates,
  columnDefs,
}: {
  initialData: Contact[];
  // Contact id -> date of its soonest pending follow-up (any initiative).
  initialFollowUpDates: Record<string, string>;
  columnDefs: ColumnDef[];
}) {
  const [rows, setRows] = useState(initialData);
  const [followUpDates, setFollowUpDates] = useState(initialFollowUpDates);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<Sort | null>(null);
  // Bumped on every new search/filter/sort so the table scrolls back to top.
  const [scrollResetKey, resetScroll] = useReducer((n: number) => n + 1, 0);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    label: string;
  } | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [openContactId, setOpenContactId] = useState<string | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [, startTransition] = useTransition();
  const tableWrapperRef = useRef<HTMLDivElement>(null);

  const filterFields = useMemo(
    () =>
      buildContactFields<Contact>(
        columnDefs,
        (c) => c,
        (c) => followUpDates[c.id] ?? null,
      ),
    [columnDefs, followUpDates],
  );
  const resetView = useCallback(() => {
    resetScroll();
    setSelectedIds((prev) => (prev.size === 0 ? prev : new Set()));
  }, []);
  const filters = useTableFilters(filterFields, resetView);
  const { conditions, setConditions } = filters;

  const toggleSort = useCallback((key: string) => {
    setSort((prev) => {
      if (!prev || prev.key !== key) return { key, dir: "asc" };
      if (prev.dir === "asc") return { key, dir: "desc" };
      return null;
    });
    resetScroll();
  }, []);

  const hasActiveFilters = search !== "" || conditions.length > 0;
  const clearFilters = useCallback(() => {
    setSearch("");
    setConditions([]);
  }, [setConditions]);
  const clearSelection = useCallback(() => setSelectedIds(new Set()), []);

  const handleInstagramCommit = useCallback((id: string, next: string) => {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, instagram: next || null } : r)),
    );
    startTransition(async () => {
      try {
        await updateInstagram(id, next);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Error al guardar");
      }
    });
  }, []);

  const handleTypeChange = useCallback((id: string, next: string[]) => {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, segments: next } : r)),
    );
    startTransition(async () => {
      try {
        await updateSegments(id, next);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Error al guardar");
      }
    });
  }, []);

  const handlePersonNameCommit = useCallback((id: string, next: string) => {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, person_name: next } : r)),
    );
    startTransition(async () => {
      try {
        await updatePersonName(id, next);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Error al guardar");
      }
    });
  }, []);

  const handleWhatsappCommit = useCallback((id: string, next: string) => {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, whatsapp: next } : r)),
    );
    startTransition(async () => {
      try {
        await updateWhatsapp(id, next);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Error al guardar");
      }
    });
  }, []);

  const handleNotesCommit = useCallback((id: string, next: string) => {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, notes: next } : r)),
    );
    startTransition(async () => {
      try {
        await updateNotes(id, next);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Error al guardar");
      }
    });
  }, []);

  // `pending` is the contact's full pending list (every initiative), soonest
  // first.
  const handleFollowUpsChange = useCallback(
    (id: string, pending: FollowUp[]) =>
      setFollowUpDates((prev) => {
        const next = { ...prev };
        if (pending[0]) next[id] = pending[0].due_date;
        else delete next[id];
        return next;
      }),
    [],
  );

  const handleDeleteRequest = useCallback(
    (target: { id: string; label: string }) => setDeleteTarget(target),
    [],
  );

  const handleDelete = (id: string) => {
    setRows((prev) => prev.filter((r) => r.id !== id));
    setSelectedIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    startTransition(async () => {
      try {
        await deleteAccount(id);
        toast.success("Cuenta eliminada");
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Error al eliminar");
      }
    });
  };

  const handleBulkDelete = () => {
    const ids = Array.from(selectedIds);
    setRows((prev) => prev.filter((r) => !selectedIds.has(r.id)));
    setSelectedIds(new Set());
    setBulkDeleteOpen(false);
    startTransition(async () => {
      try {
        await bulkDeleteAccounts(ids);
        toast.success(
          `${ids.length} contacto${ids.length === 1 ? "" : "s"} eliminado${
            ids.length === 1 ? "" : "s"
          }`,
        );
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Error al eliminar");
      }
    });
  };

  const handleCreate = async (input: {
    instagram: string | null;
    segments: string[];
    person_name: string | null;
    whatsapp: string | null;
    notes: string | null;
  }) => {
    const created = await createAccount(input);
    setRows((prev) => [created as Contact, ...prev]);
    resetScroll();
  };

  const handleCustomCommit = useCallback(
    (id: string, key: string, value: FieldValue) => {
      setRows((prev) =>
        prev.map((r) =>
          r.id === id ? { ...r, custom: { ...r.custom, [key]: value } } : r,
        ),
      );
      startTransition(async () => {
        try {
          await updateCustomValue(id, key, value);
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Error al guardar");
        }
      });
    },
    [],
  );

  // Config-driven: visible columns in `position` order (cells come from the
  // shared contact columns), each with an editable header, plus a trailing
  // "add column" cell. Column changes revalidate the page, whose key remounts
  // this table with fresh data. Every handler is a stable callback and
  // `setOpenContactId` is a state setter, so the grid's React.memo holds.
  const columns = useMemo<DataTableColumn<Contact>[]>(() => {
    const cells = buildContactColumns<Contact>(
      columnDefs,
      (c) => c,
      (c) => followUpDates[c.id] ?? null,
      {
        onPersonName: handlePersonNameCommit,
        onInstagram: handleInstagramCommit,
        onWhatsapp: handleWhatsappCommit,
        onSegments: handleTypeChange,
        onNotes: handleNotesCommit,
        onCustom: handleCustomCommit,
        onOpenContact: setOpenContactId,
      },
    );
    const visible = columnDefs
      .filter((d) => !d.hidden)
      .flatMap((def): DataTableColumn<Contact>[] => {
        const base = cells.get(def.key);
        if (!base) return [];
        return [
          {
            ...base,
            headerContent: (
              <ColumnHeaderMenu
                def={def}
                canChangeType={!def.builtin}
                removeLabel="Eliminar columna"
                onSave={(patch) => updateContactColumn(def.key, patch)}
                onRemove={
                  def.builtin ? undefined : () => removeContactColumn(def.key)
                }
              />
            ),
          },
        ];
      });
    const hidden = columnDefs.filter((d) => d.hidden);
    return [
      ...visible,
      {
        id: "__add__",
        label: "",
        width: 180,
        headerContent: (
          <AddColumnButton
            hidden={hidden}
            onCreate={async (input) => {
              await addContactColumn(input);
            }}
            onRestore={(key) => updateContactColumn(key, { hidden: false })}
          />
        ),
        cell: () => null,
      },
    ];
  }, [
    columnDefs,
    followUpDates,
    handlePersonNameCommit,
    handleInstagramCommit,
    handleWhatsappCommit,
    handleTypeChange,
    handleNotesCommit,
    handleCustomCommit,
  ]);
  const columnWidths = useColumnWidths(COLUMN_WIDTHS_KEY, columns);

  return (
    <DataTableShell
      columnWidths={columnWidths}
      toolbarStart={
        <>
          <InputGroup className="max-w-sm">
            <InputGroupInput
              placeholder="Buscar en todos los campos..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                resetScroll();
                setSelectedIds((prev) => (prev.size === 0 ? prev : new Set()));
              }}
            />
            {search && (
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  size="icon-xs"
                  aria-label="Limpiar búsqueda"
                  onClick={() => {
                    setSearch("");
                    resetScroll();
                    setSelectedIds((prev) =>
                      prev.size === 0 ? prev : new Set(),
                    );
                  }}
                >
                  <X />
                </InputGroupButton>
              </InputGroupAddon>
            )}
          </InputGroup>
          <FilterButton filters={filters} />
        </>
      }
      toolbarChips={<FilterChips filters={filters} />}
      toolbarEnd={
        <>
          <AccountsResultsCount
            rows={rows}
            search={search}
            conditions={conditions}
            fields={filterFields}
          />
          <AddAccountDialog columns={columnDefs} onCreate={handleCreate} />
        </>
      }
    >
      <AccountsResultsSection
        rows={rows}
        columns={columns}
        search={search}
        conditions={conditions}
        fields={filterFields}
        sort={sort}
        toggleSort={toggleSort}
        scrollResetKey={scrollResetKey}
        hasActiveFilters={hasActiveFilters}
        onClearFilters={clearFilters}
        selectedIds={selectedIds}
        setSelectedIds={setSelectedIds}
        tableWrapperRef={tableWrapperRef}
      />

      <ContactDialog
        contact={rows.find((r) => r.id === openContactId) ?? null}
        onClose={() => setOpenContactId(null)}
        columns={columnDefs}
        onPersonNameCommit={handlePersonNameCommit}
        onInstagramCommit={handleInstagramCommit}
        onWhatsappCommit={handleWhatsappCommit}
        onTypeChange={handleTypeChange}
        onNotesCommit={handleNotesCommit}
        onDeleteRequest={handleDeleteRequest}
        onFollowUpsChange={handleFollowUpsChange}
      />

      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(next) => !next && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar contacto?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará &quot;{deleteTarget?.label}&quot; permanentemente.
              Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleteTarget) handleDelete(deleteTarget.id);
                setDeleteTarget(null);
              }}
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={bulkDeleteOpen} onOpenChange={setBulkDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              ¿Eliminar {selectedIds.size} contacto
              {selectedIds.size === 1 ? "" : "s"}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminarán {selectedIds.size} contacto
              {selectedIds.size === 1 ? "" : "s"} permanentemente. Esta acción
              no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleBulkDelete}>
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <SelectionBar
        count={selectedIds.size}
        onClear={clearSelection}
        tableWrapperRef={tableWrapperRef}
        dismissDisabled={bulkDeleteOpen}
      >
        <Button
          variant="ghost"
          size="sm"
          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
          onClick={() => setBulkDeleteOpen(true)}
        >
          Eliminar ({selectedIds.size})
        </Button>
      </SelectionBar>
    </DataTableShell>
  );
}
