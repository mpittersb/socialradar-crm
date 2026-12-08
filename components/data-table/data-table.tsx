"use client";

// Single source of truth for the CRM's table UX/UI (scroll host, sticky
// toolbar, sticky header with sorting + column resizing, row-number/checkbox
// column with shift-range selection, virtualized rows, floating selection
// bar). The contacts table and the initiative table only describe their own
// columns, filters and actions on top of these pieces.

import {
  createContext,
  memo,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ArrowDown, ArrowUp, ArrowUpDown, X } from "lucide-react";
import { OverlayScroll } from "@/components/overlay-scroll";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

// Only the rows in view (plus overscan) are rendered; the rest of the table
// height is filled by spacer rows. Rows are measured once rendered, so this is
// just the initial guess (what a row measures today).
const ROW_HEIGHT_ESTIMATE = 41;
const ROW_OVERSCAN = 10;
export const MIN_COLUMN_WIDTH = 80;
export const SELECT_COLUMN_WIDTH = 48;

export type Sort = { key: string; dir: "asc" | "desc" };

export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
}

// --- sorting header button ---------------------------------------------------

export function SortButton({
  label,
  labelNode,
  active,
  dir,
  onClick,
}: {
  label: string;
  // Rendered instead of the plain label (e.g. an editable column header).
  labelNode?: React.ReactNode;
  active: boolean;
  dir: "asc" | "desc" | null;
  onClick: () => void;
}) {
  const Icon = !active ? ArrowUpDown : dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <span className="inline-flex max-w-full items-center gap-1 text-xs">
      {labelNode ?? label}
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={`Ordenar por ${label}`}
        onClick={onClick}
      >
        <Icon className="size-3.5" />
      </Button>
    </span>
  );
}

// --- column widths -----------------------------------------------------------

// With table-layout: fixed the <col> widths are used as-is, so content,
// sorting or paging never resizes a column; overflowing text is truncated
// instead. The first column (select) and the last (which absorbs any slack
// width) are not resizable.
export const sumWidths = (widths: number[]) =>
  widths.reduce((a, b) => a + b, 0);

export interface ColumnWidths {
  // Includes the leading select column.
  widths: number[];
  commit: (index: number, width: number | null) => void;
}

export const ColumnWidthsContext = createContext<ColumnWidths>({
  widths: [],
  commit: () => {},
});

const WIDTHS_EVENT = "crm:column-widths";

// Widths are stored per table and per column id (custom columns come and go,
// so a positional array would break). Read through useSyncExternalStore so the
// server render and hydration use the defaults.
export function useColumnWidths(
  storageKey: string,
  columns: { id: string; width: number }[],
): ColumnWidths {
  const subscribe = useCallback((onChange: () => void) => {
    window.addEventListener(WIDTHS_EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener(WIDTHS_EVENT, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);
  const raw = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return localStorage.getItem(storageKey);
      } catch {
        return null;
      }
    },
    () => null,
  );
  const overrides = useMemo<Record<string, number>>(() => {
    try {
      const parsed = JSON.parse(raw ?? "{}");
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }, [raw]);

  return useMemo(
    () => ({
      widths: [
        SELECT_COLUMN_WIDTH,
        ...columns.map((c) => overrides[c.id] ?? c.width),
      ],
      commit: (index, width) => {
        const column = columns[index - 1];
        if (!column) return;
        const next = { ...overrides };
        if (width === null) delete next[column.id];
        else next[column.id] = width;
        try {
          localStorage.setItem(storageKey, JSON.stringify(next));
          window.dispatchEvent(new Event(WIDTHS_EVENT));
        } catch {}
      },
    }),
    [columns, overrides, storageKey],
  );
}

// Drag handle on a header's right edge. While dragging it mutates the <col>
// and the --table-w var directly (re-rendering ~50 rows per pointermove would
// be far too slow) and commits to React state once on release.
export function ColumnResizer({ index }: { index: number }) {
  const { widths, commit } = useContext(ColumnWidthsContext);
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Cambiar ancho de columna"
      title="Doble clic para restablecer"
      className="absolute inset-y-0 right-0 z-10 w-1.5 cursor-col-resize touch-none transition-colors hover:bg-primary/40 active:bg-primary/60"
      onDoubleClick={() => commit(index, null)}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        const th = e.currentTarget.parentElement!;
        const col = th.closest("table")!.querySelectorAll("col")[index];
        const host = th.closest<HTMLElement>(".crm-scroll")!;
        const startX = e.clientX;
        const startW = widths[index];
        const others = sumWidths(widths) - startW;
        let next = startW;
        const onMove = (ev: PointerEvent) => {
          next = Math.max(
            MIN_COLUMN_WIDTH,
            Math.round(startW + ev.clientX - startX),
          );
          col.style.width = `${next}px`;
          host.style.setProperty("--table-w", `${others + next}px`);
        };
        const onUp = () => {
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          document.body.style.removeProperty("cursor");
          document.body.style.removeProperty("user-select");
          commit(index, next);
        };
        document.body.style.cursor = "col-resize";
        document.body.style.userSelect = "none";
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
      }}
    />
  );
}

// --- shell: scroll host + sticky toolbar --------------------------------------

// The OverlayScrollbars element that actually scrolls, for the virtualizer.
const DataTableScrollContext = createContext<{
  element: HTMLElement | null;
  toolbarHeight: number;
}>({ element: null, toolbarHeight: 0 });

export function DataTableShell({
  columnWidths,
  toolbarStart,
  toolbarChips,
  toolbarEnd,
  children,
}: {
  columnWidths: ColumnWidths;
  toolbarStart: React.ReactNode;
  toolbarChips?: React.ReactNode;
  toolbarEnd: React.ReactNode;
  children: React.ReactNode;
}) {
  const lastScrollRef = useRef({ x: 0, y: 0 });
  // The toolbar grows when its filters wrap onto more lines; the sticky
  // table header sits right below it.
  const filtersBarRef = useRef<HTMLDivElement>(null);
  const [toolbarHeight, setToolbarHeight] = useState(48);
  const [scrollElement, setScrollElement] = useState<HTMLElement | null>(null);
  const scrollContext = useMemo(
    () => ({ element: scrollElement, toolbarHeight }),
    [scrollElement, toolbarHeight],
  );
  useEffect(() => {
    const el = filtersBarRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() =>
      setToolbarHeight(el.offsetHeight),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <OverlayScroll
      className="crm-scroll h-full"
      style={
        {
          "--table-w": `${sumWidths(columnWidths.widths)}px`,
        } as React.CSSProperties
      }
      events={{
        initialized: (instance) =>
          setScrollElement(instance.elements().scrollOffsetElement),
        destroyed: () => setScrollElement(null),
        // autoHide "scroll" reveals both tracks on any scroll; tag the axis
        // that actually moved so CSS can keep the other one hidden.
        scroll: (instance) => {
          const { host, scrollOffsetElement: el } = instance.elements();
          const last = lastScrollRef.current;
          const dx = el.scrollLeft !== last.x;
          const dy = el.scrollTop !== last.y;
          lastScrollRef.current = { x: el.scrollLeft, y: el.scrollTop };
          host.dataset.axis = dx && !dy ? "x" : dy && !dx ? "y" : "xy";
        },
      }}
    >
      <ColumnWidthsContext.Provider value={columnWidths}>
        <DataTableScrollContext.Provider value={scrollContext}>
          <div
            className="flex min-h-full flex-col"
            style={
              {
                minWidth: "var(--table-w)",
                "--toolbar-h": `${toolbarHeight}px`,
              } as React.CSSProperties
            }
          >
            <div
              ref={filtersBarRef}
              className="sticky top-0 left-0 z-30 flex min-h-12 w-[100cqw] shrink-0 items-start justify-between gap-4 border-b bg-background px-3 py-2"
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">{toolbarStart}</div>
                {/* empty:hidden — the chips component may render nothing, and
                  an empty row would still add the column gap below. */}
                {toolbarChips && (
                  <div className="flex flex-wrap items-center gap-2 empty:hidden">
                    {toolbarChips}
                  </div>
                )}
              </div>
              <div className="flex h-8 items-center gap-4">{toolbarEnd}</div>
            </div>
            {children}
          </div>
        </DataTableScrollContext.Provider>
      </ColumnWidthsContext.Provider>
    </OverlayScroll>
  );
}

// --- grid -------------------------------------------------------------------

export interface DataTableColumn<T> {
  id: string;
  label: string;
  width: number;
  // Header shows the label with a sort button (keyed by `id`).
  sortable?: boolean;
  // Sticks to the left, right after the select column.
  sticky?: boolean;
  headerClassName?: string;
  // Replaces the plain label in the header (e.g. an editable column menu).
  headerContent?: React.ReactNode;
  // Extra header content (e.g. a "remove column" button).
  headerAction?: React.ReactNode;
  cellClassName?: string;
  cell: (row: T) => React.ReactNode;
}

// Fills the height of the rows that aren't rendered, so the scrollbar and the
// scroll position match the full table.
function SpacerRow({ height }: { height: number }) {
  return (
    <tr aria-hidden>
      <td colSpan={999} className="p-0" style={{ height }} />
    </tr>
  );
}

// Memoized so scrolling only renders the rows that come into view.
const DataTableRow = memo(function DataTableRow<T>({
  row,
  id,
  index,
  columns,
  isSelected,
  getRowLabel,
  onToggleRow,
  measureRef,
}: {
  row: T;
  id: string;
  index: number;
  columns: DataTableColumn<T>[];
  isSelected: boolean;
  getRowLabel: (row: T) => string;
  onToggleRow: (id: string, checked: boolean) => void;
  measureRef: (node: Element | null) => void;
}) {
  return (
    <TableRow
      ref={measureRef}
      data-index={index}
      data-state={isSelected ? "selected" : undefined}
      className="group/row"
    >
      <TableCell className="sticky left-0 z-10 w-12 bg-background py-1 pr-2 pl-1 text-right [&:has([role=checkbox])]:pr-2 group-hover/row:bg-muted group-data-[state=selected]/row:bg-muted">
        <div className="group relative flex h-4 items-center justify-end">
          <span
            className={cn(
              "text-muted-foreground text-xs tabular-nums",
              isSelected && "invisible",
              "group-hover:invisible",
            )}
          >
            {index + 1}
          </span>
          <Checkbox
            className={cn(
              "absolute right-0",
              !isSelected && "invisible group-hover:visible",
            )}
            checked={isSelected}
            onCheckedChange={(v) => onToggleRow(id, v === true)}
            aria-label={`Seleccionar ${getRowLabel(row)}`}
          />
        </div>
      </TableCell>
      {columns.map((col) => (
        <TableCell
          key={col.id}
          className={cn(
            "overflow-hidden p-1",
            col.sticky &&
              "sticky left-12 z-10 bg-background shadow-[inset_-1px_0_0_var(--border)] group-hover/row:bg-muted group-data-[state=selected]/row:bg-muted",
            col.cellClassName,
          )}
        >
          {col.cell(row)}
        </TableCell>
      ))}
    </TableRow>
  );
}) as <T>(props: {
  row: T;
  id: string;
  index: number;
  columns: DataTableColumn<T>[];
  isSelected: boolean;
  getRowLabel: (row: T) => string;
  onToggleRow: (id: string, checked: boolean) => void;
  measureRef: (node: Element | null) => void;
}) => React.ReactNode;

function DataTableGridInner<T>({
  columns,
  rows,
  scrollResetKey,
  getRowId,
  getRowLabel,
  sort,
  onSort,
  selectedIds,
  onToggleRow,
  onToggleAll,
  emptyMessage,
  hasActiveFilters,
  onClearFilters,
  wrapperRef,
  stale,
}: {
  // Must be referentially stable (memoize it): the grid is memo'd so that
  // unrelated re-renders of the page don't re-render every row.
  columns: DataTableColumn<T>[];
  rows: T[];
  // Changing it scrolls the table back to the top (new search, filter, sort).
  scrollResetKey?: unknown;
  getRowId: (row: T) => string;
  getRowLabel: (row: T) => string;
  sort: Sort | null;
  onSort: (key: string) => void;
  selectedIds: Set<string>;
  onToggleRow: (id: string, checked: boolean) => void;
  onToggleAll: (ids: string[], checked: boolean) => void;
  emptyMessage: string;
  hasActiveFilters: boolean;
  onClearFilters: () => void;
  wrapperRef?: React.RefObject<HTMLDivElement | null>;
  stale?: boolean;
}) {
  const { widths } = useContext(ColumnWidthsContext);
  const { element: scrollElement, toolbarHeight } = useContext(
    DataTableScrollContext,
  );
  const rowIds = useMemo(() => rows.map(getRowId), [rows, getRowId]);
  const selectedCount = rowIds.filter((id) => selectedIds.has(id)).length;
  const allSelected = rowIds.length > 0 && selectedCount === rowIds.length;
  const someSelected = selectedCount > 0 && !allSelected;

  // Distance from the top of the scroll content to the first body row (the
  // sticky toolbar and the header sit above it); it moves when the toolbar
  // wraps onto more lines.
  const bodyRef = useRef<HTMLTableSectionElement>(null);
  const [scrollMargin, setScrollMargin] = useState(0);
  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (!scrollElement || !body) return;
    setScrollMargin(
      body.getBoundingClientRect().top -
        scrollElement.getBoundingClientRect().top +
        scrollElement.scrollTop,
    );
  }, [scrollElement, toolbarHeight]);

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollElement,
    estimateSize: () => ROW_HEIGHT_ESTIMATE,
    overscan: ROW_OVERSCAN,
    scrollMargin,
    // Lets the server render and the first client render show the top rows
    // before the scroll host is initialized.
    initialRect: { width: 0, height: 1000 },
  });
  const virtualRows = virtualizer.getVirtualItems();
  const paddingTop = virtualRows.length
    ? virtualRows[0].start - scrollMargin
    : 0;
  const paddingBottom = virtualRows.length
    ? virtualizer.getTotalSize() - (virtualRows.at(-1)!.end - scrollMargin)
    : 0;

  const lastResetKeyRef = useRef(scrollResetKey);
  useEffect(() => {
    if (Object.is(lastResetKeyRef.current, scrollResetKey)) return;
    lastResetKeyRef.current = scrollResetKey;
    scrollElement?.scrollTo({ top: 0 });
  }, [scrollResetKey, scrollElement]);

  return (
    <div
      ref={wrapperRef}
      className={cn(
        "flex-1 transition-opacity duration-150 [&_[data-slot=table-container]]:overflow-visible",
        stale && "opacity-60",
      )}
    >
      <Table
        style={{ minWidth: "var(--table-w)" }}
        className="table-fixed [&_td:not(:last-child)]:shadow-[inset_-1px_0_0_var(--border)] [&_th]:shadow-[inset_-1px_0_0_var(--border),inset_0_-1px_0_var(--border)]"
      >
        <colgroup>
          {widths.map((w, i) => (
            <col
              key={i}
              style={i === widths.length - 1 ? undefined : { width: w }}
            />
          ))}
        </colgroup>
        <TableHeader>
          <TableRow>
            <TableHead className="sticky top-(--toolbar-h) left-0 z-20 w-12 bg-background py-1 pr-2 pl-1 text-right [&:has([role=checkbox])]:pr-2">
              <div className="group relative flex h-4 items-center justify-end">
                <span
                  className={cn(
                    "text-muted-foreground text-xs font-normal",
                    (allSelected || someSelected) && "invisible",
                    "group-hover:invisible",
                  )}
                >
                  #
                </span>
                <Checkbox
                  className={cn(
                    "absolute right-0",
                    !allSelected &&
                      !someSelected &&
                      "invisible group-hover:visible",
                  )}
                  checked={someSelected ? "indeterminate" : allSelected}
                  onCheckedChange={(v) => onToggleAll(rowIds, v === true)}
                  aria-label="Seleccionar todo"
                />
              </div>
            </TableHead>
            {columns.map((col, i) => (
              <TableHead
                key={col.id}
                className={cn(
                  "group/th sticky top-(--toolbar-h) bg-background",
                  col.sticky ? "left-12 z-20" : "z-10",
                  !col.sortable && "text-xs",
                  col.headerClassName,
                )}
              >
                {col.headerAction ? (
                  <div className="flex items-center justify-between gap-1 pr-1">
                    {col.sortable ? (
                      <SortButton
                        label={col.label}
                        labelNode={col.headerContent}
                        active={sort?.key === col.id}
                        dir={sort?.key === col.id ? sort.dir : null}
                        onClick={() => onSort(col.id)}
                      />
                    ) : (
                      (col.headerContent ?? col.label)
                    )}
                    {col.headerAction}
                  </div>
                ) : col.sortable ? (
                  <SortButton
                    label={col.label}
                    labelNode={col.headerContent}
                    active={sort?.key === col.id}
                    dir={sort?.key === col.id ? sort.dir : null}
                    onClick={() => onSort(col.id)}
                  />
                ) : (
                  (col.headerContent ?? col.label)
                )}
                {i < columns.length - 1 && <ColumnResizer index={i + 1} />}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody ref={bodyRef}>
          {rows.length === 0 && (
            <TableRow>
              <TableCell
                colSpan={columns.length + 1}
                className="h-24 text-center"
              >
                <div className="flex flex-col items-center justify-center gap-2">
                  <span>{emptyMessage}</span>
                  {hasActiveFilters && (
                    <Button variant="ghost" size="sm" onClick={onClearFilters}>
                      Limpiar filtros
                    </Button>
                  )}
                </div>
              </TableCell>
            </TableRow>
          )}
          {paddingTop > 0 && <SpacerRow height={paddingTop} />}
          {virtualRows.map((virtualRow) => {
            const row = rows[virtualRow.index];
            const id = getRowId(row);
            return (
              // Keyed by position, not row id: filtering swaps which row
              // occupies a slot on nearly every keystroke, and keying by id
              // made every Select/Checkbox in the row fully unmount and
              // remount each time (Radix mounts a hidden native control on
              // first render, then re-renders synchronously). Recycling the
              // row DOM lets those props-controlled pickers just update.
              // Cells with their own local draft state (EditableCell,
              // NotesCell) must set key={id} themselves so that state resets
              // when a slot's row changes.
              <DataTableRow
                key={virtualRow.key}
                row={row}
                id={id}
                index={virtualRow.index}
                columns={columns}
                isSelected={selectedIds.has(id)}
                getRowLabel={getRowLabel}
                onToggleRow={onToggleRow}
                measureRef={virtualizer.measureElement}
              />
            );
          })}
          {paddingBottom > 0 && <SpacerRow height={paddingBottom} />}
        </TableBody>
      </Table>
    </div>
  );
}

export const DataTableGrid = memo(
  DataTableGridInner,
) as typeof DataTableGridInner;

// --- selection --------------------------------------------------------------

// Row toggling with shift-click range selection, over the ids in display
// order. `rowIds` should be memoized to keep `toggleRow` stable.
export function useRowSelection(
  setSelectedIds: React.Dispatch<React.SetStateAction<Set<string>>>,
  rowIds: string[],
) {
  const shiftPressedRef = useRef(false);
  const lastToggledIdRef = useRef<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Shift") shiftPressedRef.current = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "Shift") shiftPressedRef.current = false;
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  const toggleRow = useCallback(
    (id: string, checked: boolean) => {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        const fromIdx = lastToggledIdRef.current
          ? rowIds.indexOf(lastToggledIdRef.current)
          : -1;
        const toIdx = rowIds.indexOf(id);
        if (shiftPressedRef.current && fromIdx !== -1 && toIdx !== -1) {
          const [start, end] =
            fromIdx < toIdx ? [fromIdx, toIdx] : [toIdx, fromIdx];
          for (let i = start; i <= end; i++) {
            if (checked) next.add(rowIds[i]);
            else next.delete(rowIds[i]);
          }
        } else if (checked) {
          next.add(id);
        } else {
          next.delete(id);
        }
        return next;
      });
      lastToggledIdRef.current = id;
    },
    [rowIds, setSelectedIds],
  );

  const toggleAll = useCallback(
    (ids: string[], checked: boolean) => {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const id of ids) {
          if (checked) next.add(id);
          else next.delete(id);
        }
        return next;
      });
    },
    [setSelectedIds],
  );

  return { toggleRow, toggleAll };
}

// Floating bar shown while rows are selected. Click-outside "light dismiss"
// clears the selection, consistent with how Select/Popover/DropdownMenu
// dismiss in this app. Clicks inside the table (row checkboxes, cell pickers)
// or the bar itself must NOT clear it, nor clicks inside a portaled overlay
// (popover content, or a dialog) opened from a row or from the bar.
// `dismissDisabled` covers AlertDialogs, which use role="alertdialog".
export function SelectionBar({
  count,
  onClear,
  tableWrapperRef,
  dismissDisabled,
  children,
}: {
  count: number;
  onClear: () => void;
  tableWrapperRef: React.RefObject<HTMLDivElement | null>;
  dismissDisabled?: boolean;
  children: React.ReactNode;
}) {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (count === 0 || dismissDisabled) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (tableWrapperRef.current?.contains(target)) return;
      if (barRef.current?.contains(target)) return;
      if (target.closest("[data-radix-popper-content-wrapper]")) return;
      if (target.closest('[role="dialog"]')) return;
      onClear();
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [count, dismissDisabled, onClear, tableWrapperRef]);

  if (count === 0) return null;
  return (
    <div className="fixed inset-x-0 bottom-6 z-40 flex justify-center px-4">
      <div
        ref={barRef}
        className="flex items-center gap-1.5 rounded-md border bg-background px-4 py-2 shadow-lg"
      >
        <span className="text-sm font-medium">
          {count} seleccionado{count === 1 ? "" : "s"}
        </span>
        <div className="h-4 w-px bg-border" />
        {children}
        <div className="h-4 w-px bg-border" />
        <Button
          variant="ghost"
          size="icon"
          onClick={onClear}
          aria-label="Cerrar selección"
        >
          <X className="size-4" />
        </Button>
      </div>
    </div>
  );
}
