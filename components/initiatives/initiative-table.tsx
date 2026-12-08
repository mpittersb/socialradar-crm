"use client";

import {
  useCallback,
  useMemo,
  useReducer,
  useRef,
  useState,
  useTransition,
} from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import {
  deleteAccount,
  updateInstagram,
  updateNotes,
  updatePersonName,
  updateSegments,
  updateWhatsapp,
} from "@/app/actions";
import {
  addFieldDef,
  removeContactsFromInitiative,
  removeFieldDef,
  setInitiativeContactColumns,
  updateFieldDef,
  updateInitiativeContacts,
  updateLinkData,
} from "@/app/initiatives/actions";
import {
  updateContactColumn,
  updateCustomValue,
} from "@/app/columns-actions";
import {
  AddColumnButton,
  ColumnHeaderMenu,
} from "@/components/data-table/column-header-menu";
import {
  BORDERLESS,
  FIELD_WIDTH,
  buildContactColumns,
  contactColumnId,
} from "@/components/contact-columns";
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
import { ContactDialog } from "@/components/contact-dialog";
import { BulkUpdateDialog } from "@/components/initiatives/bulk-update-dialog";
import {
  AddContactsDialog,
  type ContactOption,
} from "@/components/initiatives/add-contacts-dialog";
import { FieldCell } from "@/components/initiatives/field-cell";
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
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { compareForSort, isEmptyValue } from "@/lib/filters/compare";
import { buildInitiativeFields } from "@/lib/filters/contact-fields";
import { applyFilters } from "@/lib/filters/engine";
import type {
  ColumnDef,
  Contact,
  ContactPatch,
  FieldDef,
  FieldValue,
  FollowUp,
} from "@/lib/types";

export interface InitiativeContactRow {
  contact: Contact;
  data: Record<string, FieldValue>;
  // Pending follow-ups, soonest first.
  follow_ups: FollowUp[];
}

// Date of the soonest pending follow-up: what the table filters and sorts by.
const nextFollowUpAt = (r: InitiativeContactRow) =>
  r.follow_ups[0]?.due_date ?? null;

const getRowId = (r: InitiativeContactRow) => r.contact.id;
const getRowLabel = (r: InitiativeContactRow) =>
  r.contact.person_name || r.contact.instagram || "contacto";

export function InitiativeTable({
  initiativeId,
  fieldDefs,
  initialRows,
  availableContacts,
  columnDefs,
  contactColumnKeys,
}: {
  initiativeId: string;
  fieldDefs: FieldDef[];
  initialRows: InitiativeContactRow[];
  availableContacts: ContactOption[];
  // Contacts table column config (labels, types and option lists).
  columnDefs: ColumnDef[];
  // Contact columns shown next to the name, besides the initiative's fields.
  contactColumnKeys: string[];
}) {
  const [rows, setRows] = useState(initialRows);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<Sort | null>(null);
  // Bumped on every new search/filter/sort so the table scrolls back to top.
  const [scrollResetKey, resetScroll] = useReducer((n: number) => n + 1, 0);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [openContactId, setOpenContactId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    label: string;
  } | null>(null);
  const [removeSelectedOpen, setRemoveSelectedOpen] = useState(false);
  const [bulkUpdateOpen, setBulkUpdateOpen] = useState(false);
  // Rows just edited stay listed even if the edit made them stop matching the
  // filters, so a batch of edits doesn't make them vanish.
  const [keepVisibleIds, setKeepVisibleIds] = useState<Set<string>>(new Set());
  const [, startTransition] = useTransition();
  const tableWrapperRef = useRef<HTMLDivElement>(null);

  const filterFields = useMemo(
    () =>
      buildInitiativeFields<InitiativeContactRow>(
        columnDefs,
        fieldDefs,
        (r) => r.contact,
        (r) => r.data,
        nextFollowUpAt,
      ),
    [columnDefs, fieldDefs],
  );
  const resetView = useCallback(() => {
    setKeepVisibleIds(new Set());
    resetScroll();
    setSelectedIds((prev) => (prev.size === 0 ? prev : new Set()));
  }, []);
  const filters = useTableFilters(filterFields, resetView);
  const { conditions, setConditions } = filters;

  const errorToast = (err: unknown, fallback = "Error al guardar") =>
    toast.error(err instanceof Error ? err.message : fallback);

  // --- editing ---------------------------------------------------------------

  const patchContact = useCallback(
    (id: string, patch: Partial<Contact>, save: () => Promise<unknown>) => {
      setRows((prev) =>
        prev.map((r) =>
          r.contact.id === id
            ? { ...r, contact: { ...r.contact, ...patch } }
            : r,
        ),
      );
      startTransition(async () => {
        try {
          await save();
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Error al guardar");
        }
      });
    },
    [],
  );

  const handlePersonNameCommit = useCallback(
    (id: string, next: string) =>
      patchContact(id, { person_name: next }, () => updatePersonName(id, next)),
    [patchContact],
  );
  const handleInstagramCommit = useCallback(
    (id: string, next: string) =>
      patchContact(id, { instagram: next || null }, () =>
        updateInstagram(id, next),
      ),
    [patchContact],
  );
  const handleWhatsappCommit = useCallback(
    (id: string, next: string) =>
      patchContact(id, { whatsapp: next }, () => updateWhatsapp(id, next)),
    [patchContact],
  );
  const handleTypeChange = useCallback(
    (id: string, next: string[]) =>
      patchContact(id, { segments: next }, () => updateSegments(id, next)),
    [patchContact],
  );
  const handleNotesCommit = useCallback(
    (id: string, next: string) =>
      patchContact(id, { notes: next }, () => updateNotes(id, next)),
    [patchContact],
  );
  const handleCustomCommit = useCallback(
    (id: string, key: string, value: FieldValue) => {
      setRows((prev) =>
        prev.map((r) =>
          r.contact.id === id
            ? {
                ...r,
                contact: {
                  ...r.contact,
                  custom: { ...r.contact.custom, [key]: value },
                },
              }
            : r,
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

  // Rows just edited stay listed even if the edit made them stop matching.
  const keepVisible = useCallback((ids: Set<string>) => {
    setKeepVisibleIds((prev) => new Set([...prev, ...ids]));
  }, []);

  // `pending` holds the fresh pending follow-ups of `ids`; contacts with none
  // in it end up with none.
  const applyFollowUps = useCallback(
    (pending: FollowUp[], ids: string[]) => {
      setRows((prev) =>
        prev.map((r) =>
          ids.includes(r.contact.id)
            ? {
                ...r,
                follow_ups: pending.filter(
                  (f) => f.contact_id === r.contact.id,
                ),
              }
            : r,
        ),
      );
      keepVisible(new Set(ids));
    },
    [keepVisible],
  );

  const handleContactUpdated = useCallback(
    (id: string) => keepVisible(new Set([id])),
    [keepVisible],
  );

  const handleFollowUpsChange = useCallback(
    (id: string, pending: FollowUp[]) => applyFollowUps(pending, [id]),
    [applyFollowUps],
  );

  const handleBulkUpdate = async (patch: ContactPatch) => {
    const ids = Array.from(selectedIds);
    try {
      await updateInitiativeContacts({
        initiativeId,
        contactIds: ids,
        patch,
      });
      keepVisible(new Set(ids));
      toast.success(
        `${ids.length} contacto${ids.length === 1 ? "" : "s"} actualizado${
          ids.length === 1 ? "" : "s"
        }`,
      );
      // The dialog and the selection stay so several edits can be chained.
      return true;
    } catch (err) {
      errorToast(err);
      return false;
    }
  };

  const commitField = useCallback(
    (contactId: string, key: string, value: FieldValue) => {
      setRows((prev) =>
        prev.map((r) =>
          r.contact.id === contactId
            ? { ...r, data: { ...r.data, [key]: value } }
            : r,
        ),
      );
      startTransition(async () => {
        try {
          await updateLinkData(contactId, initiativeId, key, value);
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Error al guardar");
        }
      });
    },
    [initiativeId],
  );

  const handleDeleteContact = (id: string) => {
    setRows((prev) => prev.filter((r) => r.contact.id !== id));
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
        errorToast(err, "Error al eliminar");
      }
    });
  };

  const handleRemoveSelected = () => {
    const ids = Array.from(selectedIds);
    setRows((prev) => prev.filter((r) => !selectedIds.has(r.contact.id)));
    setSelectedIds(new Set());
    setRemoveSelectedOpen(false);
    startTransition(async () => {
      try {
        await removeContactsFromInitiative(ids, initiativeId);
        toast.success(
          `${ids.length} contacto${ids.length === 1 ? "" : "s"} quitado${
            ids.length === 1 ? "" : "s"
          } de la iniciativa`,
        );
      } catch (err) {
        errorToast(err, "Error al quitar");
      }
    });
  };

  // --- columns ---------------------------------------------------------------

  // Contact columns this table can show: every contacts-table column except
  // the name (always shown) and follow-up dates (the initiative has its own).
  const contactColumnChoices = useMemo(
    () =>
      columnDefs.filter(
        (d) => d.key !== "person_name" && d.type !== "follow_up",
      ),
    [columnDefs],
  );
  const shownContactColumns = useMemo(
    () => contactColumnChoices.filter((d) => contactColumnKeys.includes(d.key)),
    [contactColumnChoices, contactColumnKeys],
  );

  // Stable (memoized) so the grid's React.memo holds. The name is fixed, then
  // the contact columns picked for this initiative (in the contacts table's
  // order; edits go to the contact), then the initiative's own fields.
  const columns = useMemo<DataTableColumn<InitiativeContactRow>[]>(() => {
    const cells = buildContactColumns<InitiativeContactRow>(
      columnDefs,
      (r) => r.contact,
      nextFollowUpAt,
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
    const setShown = (keys: string[]) =>
      setInitiativeContactColumns(initiativeId, keys);
    const nameColumn = cells.get("person_name");
    return [
      ...(nameColumn ? [nameColumn] : []),
      ...shownContactColumns.flatMap(
        (def): DataTableColumn<InitiativeContactRow>[] => {
          const base = cells.get(def.key);
          if (!base) return [];
          return [
            {
              ...base,
              headerContent: (
                <ColumnHeaderMenu
                  def={def}
                  canChangeType={false}
                  removeLabel="Ocultar en esta iniciativa"
                  confirmRemove={false}
                  onSave={(patch) => updateContactColumn(def.key, patch)}
                  onRemove={() =>
                    setShown(contactColumnKeys.filter((k) => k !== def.key))
                  }
                />
              ),
            },
          ];
        },
      ),
      ...fieldDefs.map((def): DataTableColumn<InitiativeContactRow> => ({
        id: `f:${def.key}`,
        label: def.label,
        width: FIELD_WIDTH[def.type],
        sortable: true,
        headerContent: (
          <ColumnHeaderMenu
            def={def}
            canChangeType
            removeLabel="Quitar columna"
            onSave={(patch) => updateFieldDef(initiativeId, def.key, patch)}
            onRemove={() => removeFieldDef(initiativeId, def.key)}
          />
        ),
        cell: (row) => (
          <FieldCell
            // Cells with local draft state reset when a recycled row slot
            // shows a different contact.
            key={row.contact.id}
            def={def}
            value={
              def.type === "follow_up" ? nextFollowUpAt(row) : row.data[def.key]
            }
            onCommit={(next) => commitField(row.contact.id, def.key, next)}
            className={BORDERLESS}
          />
        ),
      })),
      {
        id: "__add__",
        label: "",
        width: 180,
        headerContent: (
          <AddColumnButton
            onCreate={async (input) => {
              await addFieldDef(initiativeId, input);
            }}
            hidden={contactColumnChoices.filter(
              (d) => !contactColumnKeys.includes(d.key),
            )}
            hiddenLabel="Columnas de contacto"
            onRestore={(key) => setShown([...contactColumnKeys, key])}
          />
        ),
        cell: () => null,
      },
    ];
  }, [
    columnDefs,
    contactColumnChoices,
    contactColumnKeys,
    shownContactColumns,
    fieldDefs,
    initiativeId,
    handlePersonNameCommit,
    handleInstagramCommit,
    handleWhatsappCommit,
    handleTypeChange,
    handleNotesCommit,
    handleCustomCommit,
    commitField,
  ]);
  const columnWidths = useColumnWidths(
    `crm.initiativeColumnWidths.${initiativeId}`,
    columns,
  );

  // --- filtering, sorting, paging --------------------------------------------

  const debouncedSearch = useDebouncedValue(search, 200);
  const isStale = debouncedSearch !== search;

  // Searches the name, the contact columns shown and the initiative's fields.
  const searchIndex = useMemo(() => {
    const shownIds = new Set(shownContactColumns.map(contactColumnId));
    const contactFields = filterFields.filter((f) => shownIds.has(f.id));
    const index = new Map<string, string>();
    for (const r of rows) {
      const values = [
        ...contactFields.map((f) => f.get(r)),
        ...Object.values(r.data),
      ].filter((v) => !isEmptyValue(v));
      index.set(
        r.contact.id,
        `${r.contact.person_name ?? ""} ${values.join(" ")}`.toLowerCase(),
      );
    }
    return index;
  }, [rows, shownContactColumns, filterFields]);

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    const searched = q
      ? rows.filter((r) => (searchIndex.get(r.contact.id) ?? "").includes(q))
      : rows;
    const matched = applyFilters(searched, conditions, filterFields);
    if (matched === searched || keepVisibleIds.size === 0) return matched;
    const matchedIds = new Set(matched.map(getRowId));
    return searched.filter(
      (r) => matchedIds.has(r.contact.id) || keepVisibleIds.has(r.contact.id),
    );
  }, [
    rows,
    searchIndex,
    debouncedSearch,
    conditions,
    filterFields,
    keepVisibleIds,
  ]);

  const sorted = useMemo(() => {
    if (!sort) return filtered;
    // Sort keys are the filter field ids (contact column ids or "f:<key>"),
    // so values are compared by type.
    const field = filterFields.find((f) => f.id === sort.key);
    if (!field) return filtered;
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) =>
      compareForSort(field.get(a) ?? null, field.get(b) ?? null, dir),
    );
  }, [filtered, sort, filterFields]);

  const rowIds = useMemo(() => sorted.map(getRowId), [sorted]);
  const { toggleRow, toggleAll } = useRowSelection(setSelectedIds, rowIds);

  const toggleSort = useCallback((key: string) => {
    setSort((prev) => {
      if (!prev || prev.key !== key) return { key, dir: "asc" };
      if (prev.dir === "asc") return { key, dir: "desc" };
      return null;
    });
    resetScroll();
  }, []);

  const clearSelection = useCallback(() => setSelectedIds(new Set()), []);
  const changeSearch = useCallback((next: string) => {
    setSearch(next);
    resetScroll();
    setSelectedIds((prev) => (prev.size === 0 ? prev : new Set()));
  }, []);
  const clearFilters = useCallback(() => {
    changeSearch("");
    setConditions([]);
  }, [changeSearch, setConditions]);

  const openContact = rows.find((r) => r.contact.id === openContactId);
  const selectedWithFollowUpCount = useMemo(
    () =>
      rows.filter(
        (r) => selectedIds.has(r.contact.id) && r.follow_ups.length > 0,
      ).length,
    [rows, selectedIds],
  );

  return (
    <DataTableShell
      columnWidths={columnWidths}
      toolbarStart={
        <>
          <InputGroup className="max-w-sm">
            <InputGroupInput
              placeholder="Buscar en todos los campos..."
              value={search}
              onChange={(e) => changeSearch(e.target.value)}
            />
            {search && (
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  size="icon-xs"
                  aria-label="Limpiar búsqueda"
                  onClick={clearFilters}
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
          <span className="text-muted-foreground text-sm whitespace-nowrap">
            {filtered.length} contacto{filtered.length === 1 ? "" : "s"}
          </span>
          <AddContactsDialog
            initiativeId={initiativeId}
            availableContacts={availableContacts}
          />
        </>
      }
    >
      <DataTableGrid
        columns={columns}
        rows={sorted}
        scrollResetKey={scrollResetKey}
        getRowId={getRowId}
        getRowLabel={getRowLabel}
        sort={sort}
        onSort={toggleSort}
        selectedIds={selectedIds}
        onToggleRow={toggleRow}
        onToggleAll={toggleAll}
        emptyMessage={
          rows.length === 0
            ? "Esta iniciativa aún no tiene contactos. Usa «Añadir contactos»."
            : "Sin resultados."
        }
        hasActiveFilters={search !== "" || conditions.length > 0}
        onClearFilters={clearFilters}
        wrapperRef={tableWrapperRef}
        stale={isStale}
      />

      <ContactDialog
        contact={openContact?.contact ?? null}
        onClose={() => setOpenContactId(null)}
        columns={columnDefs}
        onPersonNameCommit={handlePersonNameCommit}
        onInstagramCommit={handleInstagramCommit}
        onWhatsappCommit={handleWhatsappCommit}
        onTypeChange={handleTypeChange}
        onNotesCommit={handleNotesCommit}
        initiative={{
          id: initiativeId,
          onUpdated: handleContactUpdated,
          onFollowUpsChange: handleFollowUpsChange,
        }}
        onDeleteRequest={setDeleteTarget}
      />

      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(next) => !next && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar contacto?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará &quot;{deleteTarget?.label}&quot; permanentemente de
              todas las iniciativas. Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleteTarget) handleDeleteContact(deleteTarget.id);
                setDeleteTarget(null);
              }}
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={removeSelectedOpen}
        onOpenChange={setRemoveSelectedOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              ¿Quitar {selectedIds.size} contacto
              {selectedIds.size === 1 ? "" : "s"} de la iniciativa?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Se pierden sus valores en esta iniciativa. Los contactos siguen
              existiendo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleRemoveSelected}>
              Quitar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <BulkUpdateDialog
        open={bulkUpdateOpen}
        onOpenChange={setBulkUpdateOpen}
        initiativeId={initiativeId}
        contactIds={Array.from(selectedIds)}
        withFollowUpCount={selectedWithFollowUpCount}
        onSubmit={handleBulkUpdate}
        onFollowUpsChange={applyFollowUps}
      />

      <SelectionBar
        count={selectedIds.size}
        onClear={clearSelection}
        tableWrapperRef={tableWrapperRef}
        dismissDisabled={removeSelectedOpen || bulkUpdateOpen}
      >
        <Button
          variant="outline"
          size="sm"
          onClick={() => setBulkUpdateOpen(true)}
        >
          Actualizar
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
          onClick={() => setRemoveSelectedOpen(true)}
        >
          Quitar de la iniciativa ({selectedIds.size})
        </Button>
      </SelectionBar>
    </DataTableShell>
  );
}
