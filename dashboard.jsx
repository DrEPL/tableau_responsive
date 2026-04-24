import { useState, useMemo, useCallback, useRef, useEffect } from "react";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  flexRender,
  createColumnHelper,
} from "@tanstack/react-table";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragOverlay,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  horizontalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

// ─── MOCK DATA ────────────────────────────────────────────────────────────────

const ROLES = ["Admin", "Editor", "Viewer", "Manager", "Developer", "Designer", "Analyst"];
const STATUSES = ["Active", "Inactive", "Pending", "Suspended", "Invited"];
const DEPARTMENTS = ["Engineering", "Marketing", "Sales", "HR", "Finance", "Design", "Product"];
const REGIONS = ["Paris", "Lyon", "Marseille", "Bordeaux", "Lille", "Nantes", "Toulouse", "Dakar"];

function rand(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function randDate() {
  const start = new Date(2022, 0, 1);
  const end = new Date(2025, 11, 31);
  return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()))
    .toISOString().split("T")[0];
}

const FIRST_NAMES = ["Alice","Bob","Carlos","Diana","Ethan","Fatima","Gabriel","Hana","Ivan","Julia",
  "Kevin","Laura","Mohamed","Nina","Oscar","Priya","Quentin","Rosa","Sam","Tina",
  "Umar","Vera","Wade","Xena","Yuki","Zara","Aaron","Bella","Cyrus","Dina"];
const LAST_NAMES = ["Martin","Johnson","Silva","Chen","Müller","Dubois","García","Kim","Okonkwo",
  "Patel","Rousseau","Tanaka","Williams","Nakamura","Schneider","Ibrahim","Costa",
  "Andersen","Petrov","Yamamoto","Bernard","Kowalski","Ahmed","Larsson","Fischer"];

const generateData = () =>
  Array.from({ length: 52 }, (_, i) => {
    const first = rand(FIRST_NAMES);
    const last = rand(LAST_NAMES);
    return {
      id: `USR-${String(i + 1).padStart(3, "0")}`,
      name: `${first} ${last}`,
      email: `${first.toLowerCase()}.${last.toLowerCase()}@corp.io`,
      role: rand(ROLES),
      department: rand(DEPARTMENTS),
      status: rand(STATUSES),
      region: rand(REGIONS),
      sessions: randInt(1, 340),
      createdAt: randDate(),
    };
  });

const mockData = generateData();

// ─── ICONS ───────────────────────────────────────────────────────────────────

const Icon = ({ d, size = 16, className = "" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d={d} />
  </svg>
);

const Icons = {
  arrowUp: "M12 19V5M5 12l7-7 7 7",
  arrowDown: "M12 5v14M19 12l-7 7-7-7",
  arrowsUpDown: "M7 16V4m0 0L3 8m4-4l4 4M17 8v12m0 0l4-4m-4 4l-4-4",
  chevronLeft: "M15 18l-6-6 6-6",
  chevronRight: "M9 18l6-6-6-6",
  chevronsLeft: "M11 17l-5-5 5-5M18 17l-5-5 5-5",
  chevronsRight: "M6 17l5-5-5-5M13 17l5-5-5-5",
  trash: "M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6",
  maximize: "M8 3H5a2 2 0 00-2 2v3M21 8V5a2 2 0 00-2-2h-3M3 16v3a2 2 0 002 2h3M16 21h3a2 2 0 002-2v-3",
  minimize: "M8 3v3a2 2 0 01-2 2H3M21 8h-3a2 2 0 01-2-2V3M3 16h3a2 2 0 012 2v3M16 21v-3a2 2 0 012-2h3",
  filter: "M22 3H2l8 9.46V19l4 2v-8.54L22 3",
  grip: "M8 6h.01M8 10h.01M8 14h.01M12 6h.01M12 10h.01M12 14h.01M16 6h.01M16 10h.01M16 14h.01",
  search: "M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0",
  x: "M18 6L6 18M6 6l12 12",
  check: "M20 6L9 17l-5-5",
  users: "M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75",
  activity: "M22 12h-4l-3 9L9 3l-3 9H2",
  zap: "M13 2L3 14h9l-1 8 10-12h-9l1-8",
  clock: "M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10zM12 6v6l4 2",
};

// ─── STATUS BADGE ─────────────────────────────────────────────────────────────

const statusConfig = {
  Active:    { bg: "bg-emerald-500/12 ring-1 ring-emerald-400/30", text: "text-emerald-700", dot: "bg-emerald-500" },
  Inactive:  { bg: "bg-slate-500/10 ring-1 ring-slate-400/30",   text: "text-slate-600",   dot: "bg-slate-500" },
  Pending:   { bg: "bg-amber-500/12 ring-1 ring-amber-400/35",   text: "text-amber-700",   dot: "bg-amber-500" },
  Suspended: { bg: "bg-rose-500/12 ring-1 ring-rose-400/35",     text: "text-rose-700",     dot: "bg-rose-500" },
  Invited:   { bg: "bg-violet-500/12 ring-1 ring-violet-400/35",  text: "text-violet-700",  dot: "bg-violet-500" },
};

const StatusBadge = ({ status }) => {
  const cfg = statusConfig[status] || statusConfig.Inactive;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold backdrop-blur-sm ${cfg.bg} ${cfg.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {status}
    </span>
  );
};

// ─── DRAG HANDLE HEADER CELL ─────────────────────────────────────────────────

const DraggableHeader = ({ header, onOpenFilterOverlay }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: header.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
    width: header.getSize(),
    minWidth: header.getSize(),
    maxWidth: header.getSize(),
    position: "relative",
  };

  const sorted = header.column.getIsSorted();
  const canSort = header.column.getCanSort();
  const isSelect = header.id === "select";

  return (
      <th
      ref={setNodeRef}
      style={style}
      className={`
        relative select-none overflow-hidden border-b border-r border-[#dbe5f0] last:border-r-0
        bg-[#f8fafc] px-3 py-3 text-left text-xs font-semibold uppercase
        tracking-widest text-[#475569] transition-colors duration-150
        ${isDragging ? "z-50 shadow-2xl" : ""}
        ${isSelect ? "" : "group"}
      `}
    >
      <div className="flex items-center gap-1.5">
        {!isSelect && (
          <span
            {...attributes}
            {...listeners}
            className="inline-flex items-center justify-center w-5 h-5 rounded-md cursor-grab active:cursor-grabbing text-[#1d4ed8] bg-[#dbeafe] ring-1 ring-[#bfdbfe] hover:bg-[#bfdbfe] transition-colors shrink-0"
            title="Glisser pour deplacer la colonne"
          >
            <Icon d={Icons.grip} size={11} />
          </span>
        )}
        <button
          onClick={canSort ? header.column.getToggleSortingHandler() : undefined}
          className={`flex items-center gap-1 flex-1 min-w-0 ${canSort ? "cursor-pointer hover:text-[#0f172a]" : "cursor-default"} transition-colors`}
        >
          <span className="truncate">{flexRender(header.column.columnDef.header, header.getContext())}</span>
          {canSort && (
            <span className="shrink-0 ml-0.5">
              {sorted === "asc" ? (
                <Icon d={Icons.arrowUp} size={11} className="text-[#2563eb]" />
              ) : sorted === "desc" ? (
                <Icon d={Icons.arrowDown} size={11} className="text-[#2563eb]" />
              ) : (
                <Icon d={Icons.arrowsUpDown} size={10} className="opacity-30 group-hover:opacity-60 transition-opacity" />
              )}
            </span>
          )}
        </button>
        {!isSelect && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onOpenFilterOverlay(header.column.id, e.currentTarget);
            }}
            className="inline-flex items-center justify-center w-5 h-5 rounded-md text-[#475569] hover:text-[#1d4ed8] hover:bg-[#e2e8f0] transition-colors shrink-0"
            title="Actions filtre"
          >
            <Icon d={Icons.filter} size={11} />
          </button>
        )}
      </div>

      {/* Resize Handle */}
      {header.column.getCanResize() && (
        <div
          onMouseDown={header.getResizeHandler()}
          onTouchStart={header.getResizeHandler()}
          className={`
            absolute right-0 top-0 h-full w-px cursor-col-resize select-none touch-none
            bg-[#dbe5f0] hover:bg-[#2563eb]/55 active:bg-[#2563eb]
            transition-colors duration-150
            ${header.column.getIsResizing() ? "bg-[#2563eb]" : ""}
          `}
        />
      )}
    </th>
  );
};

// ─── STAT CARD ────────────────────────────────────────────────────────────────

const StatCard = ({ label, value, sub, iconPath, color }) => (
  <div className="bg-white/65 backdrop-blur-xl border border-white/70 shadow-[0_10px_40px_-24px_rgba(15,23,42,0.75)] rounded-2xl p-4 flex items-center gap-4 hover:shadow-[0_16px_45px_-20px_rgba(37,99,235,0.35)] hover:border-[#c7d7f7] transition-all duration-300">
    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-lg ${color}`}>
      <Icon d={iconPath} size={18} className="text-white" />
    </div>
    <div className="min-w-0">
      <p className="text-[10px] text-[#64748b] uppercase tracking-[0.2em] font-semibold">{label}</p>
      <p className="text-xl font-bold text-[#0f172a] font-mono leading-tight mt-0.5">{value}</p>
      <p className="text-xs text-[#475569] truncate">{sub}</p>
    </div>
  </div>
);

// ─── MAIN DASHBOARD ───────────────────────────────────────────────────────────

export default function Dashboard() {
  const [data, setData] = useState(mockData);
  const [sorting, setSorting] = useState([]);
  const [globalFilter, setGlobalFilter] = useState("");
  const [columnFilters, setColumnFilters] = useState([]);
  const [rowSelection, setRowSelection] = useState({});
  const [columnOrder, setColumnOrder] = useState([]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [activeId, setActiveId] = useState(null);
  const [showFilters, setShowFilters] = useState(false);
  const [activeFilterColumn, setActiveFilterColumn] = useState(null);
  const [filterPopoverPos, setFilterPopoverPos] = useState({ x: 0, y: 0, placement: "bottom" });
  const [columnSizing, setColumnSizing] = useState({});
  const fullscreenWrapperRef = useRef(null);
  const filterPopoverRef = useRef(null);

  const columnHelper = createColumnHelper();

  const columns = useMemo(() => [
    columnHelper.display({
      id: "select",
      size: 48,
      enableResizing: false,
      enableSorting: false,
      header: ({ table }) => (
        <div className="flex items-center justify-center">
          <input
            type="checkbox"
            checked={table.getIsAllPageRowsSelected()}
            ref={el => { if (el) el.indeterminate = table.getIsSomePageRowsSelected(); }}
            onChange={table.getToggleAllPageRowsSelectedHandler()}
            className="w-4 h-4 rounded border-[#cbd5e1] bg-white accent-[#2563eb] cursor-pointer"
          />
        </div>
      ),
      cell: ({ row }) => (
        <div className="flex items-center justify-center">
          <input
            type="checkbox"
            checked={row.getIsSelected()}
            onChange={row.getToggleSelectedHandler()}
            className="w-4 h-4 rounded border-[#cbd5e1] bg-white accent-[#2563eb] cursor-pointer"
          />
        </div>
      ),
    }),
    columnHelper.accessor("id", {
      header: "ID", size: 100,
      cell: info => <span className="font-mono text-xs text-[#64748b]">{info.getValue()}</span>,
    }),
    columnHelper.accessor("name", {
      header: "Nom", size: 170,
      cell: info => <span className="text-sm font-medium text-[#0f172a] truncate">{info.getValue()}</span>
    }),
    columnHelper.accessor("email", {
      header: "Email", size: 210,
      cell: info => <span className="text-xs text-[#2563eb] truncate">{info.getValue()}</span>,
    }),
    columnHelper.accessor("role", {
      header: "Rôle", size: 120,
      cell: info => <span className="text-sm text-[#334155]">{info.getValue()}</span>,
    }),
    columnHelper.accessor("department", {
      header: "Département", size: 130,
      cell: info => <span className="text-sm text-[#334155]">{info.getValue()}</span>,
    }),
    columnHelper.accessor("status", {
      header: "Statut", size: 120,
      cell: info => <StatusBadge status={info.getValue()} />,
    }),
    columnHelper.accessor("region", {
      header: "Région", size: 120,
      cell: info => <span className="text-sm text-[#334155]">{info.getValue()}</span>,
    }),
    columnHelper.accessor("sessions", {
      header: "Sessions", size: 100,
      cell: info => <span className="text-xs font-mono text-[#475569]">{info.getValue()}</span>
    }),
    columnHelper.accessor("createdAt", {
      header: "Créé le", size: 110,
      cell: info => <span className="text-xs font-mono text-[#64748b]">{info.getValue()}</span>,
    }),
  ], []);

  const table = useReactTable({
    data,
    columns,
    state: { sorting, globalFilter, columnFilters, rowSelection, columnOrder, columnSizing },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onColumnFiltersChange: setColumnFilters,
    onRowSelectionChange: setRowSelection,
    onColumnOrderChange: setColumnOrder,
    onColumnSizingChange: setColumnSizing,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    enableColumnResizing: true,
    columnResizeMode: "onChange",
    initialState: { pagination: { pageSize: 10 } },
  });

  useEffect(() => {
    setColumnOrder(table.getAllLeafColumns().map(c => c.id));
  }, []);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragStart = useCallback((event) => setActiveId(event.active.id), []);

  const handleDragEnd = useCallback((event) => {
    const { active, over } = event;
    setActiveId(null);
    if (active && over && active.id !== over.id) {
      setColumnOrder(prev => {
        const oldIndex = prev.indexOf(active.id);
        const newIndex = prev.indexOf(over.id);
        return arrayMove(prev, oldIndex, newIndex);
      });
    }
  }, []);

  const handleDeleteSelected = useCallback(() => {
    const selectedIds = Object.keys(rowSelection).map(idx => table.getRowModel().rows[parseInt(idx)]?.original.id).filter(Boolean);
    setData(prev => prev.filter(row => !selectedIds.includes(row.id)));
    setRowSelection({});
  }, [rowSelection, table]);

  const handleSortOverlay = useCallback((desc) => {
    if (!activeFilterColumn) return;
    setSorting([{ id: activeFilterColumn, desc }]);
    setShowFilters(false);
    setActiveFilterColumn(null);
  }, [activeFilterColumn]);

  const handleTextTransform = useCallback((transform) => {
    if (!activeFilterColumn) return;
    setData((prev) =>
      prev.map((row) => {
        const value = row[activeFilterColumn];
        if (typeof value !== "string") return row;
        return {
          ...row,
          [activeFilterColumn]:
            transform === "upper" ? value.toUpperCase() : value.toLowerCase(),
        };
      })
    );
    setShowFilters(false);
    setActiveFilterColumn(null);
  }, [activeFilterColumn]);

  const openFilterPopover = useCallback((columnId, targetEl) => {
    if (!targetEl) return;
    const rect = targetEl.getBoundingClientRect();
    const menuWidth = 220;
    const menuHeight = 190;
    const gap = 8;
    const margin = 8;

    let x = rect.left;
    if (x + menuWidth > window.innerWidth - margin) x = window.innerWidth - menuWidth - margin;
    if (x < margin) x = margin;

    let y = rect.bottom + gap;
    let placement = "bottom";
    if (y + menuHeight > window.innerHeight - margin) {
      y = rect.top - menuHeight - gap;
      placement = "top";
    }
    if (y < margin) {
      y = Math.max(margin, Math.min(window.innerHeight - menuHeight - margin, rect.bottom + gap));
      placement = "bottom";
    }

    setActiveFilterColumn(columnId);
    setFilterPopoverPos({ x, y, placement });
    setShowFilters(true);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const el = fullscreenWrapperRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      try { await el.requestFullscreen(); setIsFullscreen(true); } catch {}
    } else {
      try { await document.exitFullscreen(); setIsFullscreen(false); } catch {}
    }
  }, []);

  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

  useEffect(() => {
    if (!showFilters) return;

    const handlePointerDown = (event) => {
      if (filterPopoverRef.current && !filterPopoverRef.current.contains(event.target)) {
        setShowFilters(false);
        setActiveFilterColumn(null);
      }
    };
    const handleEsc = (event) => {
      if (event.key === "Escape") {
        setShowFilters(false);
        setActiveFilterColumn(null);
      }
    };
    const handleViewportChange = () => {
      setShowFilters(false);
      setActiveFilterColumn(null);
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleEsc);
    window.addEventListener("resize", handleViewportChange);
    window.addEventListener("scroll", handleViewportChange, true);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleEsc);
      window.removeEventListener("resize", handleViewportChange);
      window.removeEventListener("scroll", handleViewportChange, true);
    };
  }, [showFilters]);

  const selectedCount = Object.keys(rowSelection).length;
  const { rows } = table.getRowModel();
  const colOrder = table.getState().columnOrder;
  const headers = table.getFlatHeaders().filter(h => colOrder.includes(h.id));

  // Stats
  const activeCount = data.filter(d => d.status === "Active").length;
  const totalSessions = data.reduce((a, d) => a + d.sessions, 0);
  const filterableColumns = [
    { id: "name", label: "Nom" },
    { id: "email", label: "Email" },
    { id: "role", label: "Role" },
    { id: "department", label: "Departement" },
    { id: "status", label: "Statut" },
    { id: "region", label: "Region" },
    { id: "createdAt", label: "Date de creation" },
  ];
  const activeFilterLabel = filterableColumns.find((col) => col.id === activeFilterColumn)?.label ?? "Colonne";

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_10%_-20%,#dbeafe_0%,transparent_35%),radial-gradient(circle_at_90%_120%,#ede9fe_0%,transparent_40%),linear-gradient(180deg,#f8fbff_0%,#f1f5ff_100%)] text-[#0f172a] font-sans"
      style={{ fontFamily: "'IBM Plex Mono', 'Fira Code', monospace" }}>

      {/* Sidebar mock strip */}
      <div className="flex h-screen overflow-hidden">
        <aside className="w-16 bg-white/65 backdrop-blur-xl border-r border-white/70 shadow-[inset_-1px_0_0_0_rgba(148,163,184,0.2)] flex flex-col items-center py-6 gap-6 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-[#2563eb]  flex items-center justify-center text-white font-bold text-sm shadow-lg shadow-blue-400/30">D</div>
          {[Icons.users, Icons.activity, Icons.zap, Icons.clock].map((d, i) => (
            <button key={i} className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-200 ${i === 0 ? "bg-linear-to-br from-[#eff6ff] to-[#e0e7ff] ring-1 ring-[#bfdbfe] text-[#2563eb] shadow-md" : "text-[#64748b] hover:text-[#1e293b] hover:bg-white hover:ring-1 hover:ring-[#dbe5f0]"}`}>
              <Icon d={d} size={16} />
            </button>
          ))}
        </aside>

        {/* Main */}
        <main className="flex-1 flex flex-col overflow-hidden">
          {/* Top bar */}
          <header className="h-16 bg-white/60 backdrop-blur-xl border-b border-white/70 flex items-center justify-between px-6 shrink-0">
            <div>
              <h1 className="text-sm font-bold text-[#0f172a] tracking-[0.15em] uppercase">Dashboard Utilisateurs</h1>
              <p className="text-xs text-[#64748b]">Dr EPL • Tableau dynamique</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#64748b] font-mono px-2.5 py-1 rounded-full bg-white/70 ring-1 ring-[#dbe5f0]">{new Date().toLocaleDateString("fr-FR")}</span>
              <div className="w-8 h-8 rounded-full bg-linear-to-br from-[#2563eb] via-[#2563eb] to-[#2563eb] flex items-center justify-center text-xs text-white font-bold shadow-lg shadow-indigo-300/40">A</div>
            </div>
          </header>

          <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-6">
            {/* Stats */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard label="Total Users" value={data.length} sub={`${activeCount} actifs`} iconPath={Icons.users} color="bg-gradient-to-br from-[#2563eb] to-[#3b82f6]" />
              <StatCard label="Sessions" value={totalSessions.toLocaleString()} sub="toutes plateformes" iconPath={Icons.activity} color="bg-gradient-to-br from-[#059669] to-[#14b8a6]" />
              <StatCard label="Actifs" value={activeCount} sub={`${Math.round(activeCount/data.length*100)}% du total`} iconPath={Icons.zap} color="bg-gradient-to-br from-[#7c3aed] to-[#a855f7]" />
              <StatCard label="Régions" value={[...new Set(data.map(d=>d.region))].length} sub="couverture géo" iconPath={Icons.clock} color="bg-gradient-to-br from-[#ea580c] to-[#f97316]" />
            </div>

            {/* Table Section */}
            <div
              ref={fullscreenWrapperRef}
              className={
                isFullscreen
                  ? "fixed inset-0 z-50 p-4 sm:p-6 lg:p-8 pointer-events-none bg-[radial-gradient(circle_at_10%_-20%,#dbeafe_0%,transparent_35%),radial-gradient(circle_at_90%_120%,#ede9fe_0%,transparent_40%),linear-gradient(180deg,#f8fbff_0%,#f1f5ff_100%)]"
                  : "flex-1 min-h-0"
              }
            >
              <div
                className={`
                  flex flex-col border border-white/70 rounded-2xl overflow-hidden
                  bg-white/60 backdrop-blur-xl shadow-[0_24px_60px_-35px_rgba(15,23,42,0.55)] transition-all duration-300
                  h-full pointer-events-auto
                `}
              >
              {/* Table toolbar */}
              <div className="flex items-center gap-3 px-4 py-3 bg-white/55 backdrop-blur-xl border-b border-white/70 shrink-0 flex-wrap gap-y-2">
                {/* Search */}
                <div className="relative flex-1 min-w-[180px] max-w-xs">
                  <Icon d={Icons.search} size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
                  <input
                    value={globalFilter}
                    onChange={e => setGlobalFilter(e.target.value)}
                    placeholder="Rechercher..."
                    className="w-full pl-8 pr-3 py-2 text-xs bg-white/90 border border-[#dbe5f0] rounded-xl text-[#0f172a] placeholder-[#94a3b8] focus:outline-none focus:border-[#2563eb] focus:ring-4 focus:ring-blue-100 transition-all"
                  />
                  {globalFilter && (
                    <button onClick={() => setGlobalFilter("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-[#334155]">
                      <Icon d={Icons.x} size={12} />
                    </button>
                  )}
                </div>

                <div className="flex-1" />

                {/* Selected actions */}
                {selectedCount > 0 && (
                  <div className="flex items-center gap-2 animate-pulse-once">
                    <span className="text-xs text-[#334155] font-mono">{selectedCount} sélectionné{selectedCount > 1 ? "s" : ""}</span>
                    <button
                      onClick={handleDeleteSelected}
                      className="flex items-center gap-1.5 px-3 py-2 text-xs bg-rose-500/10 border border-rose-300/60 text-rose-700 rounded-xl hover:bg-rose-500/15 transition-colors"
                    >
                      <Icon d={Icons.trash} size={12} /> Supprimer
                    </button>
                  </div>
                )}

                {/* Fullscreen */}
                <button
                  onClick={toggleFullscreen}
                  title={isFullscreen ? "Quitter le plein écran" : "Plein écran"}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs bg-white/90 border border-[#dbe5f0] text-[#475569] rounded-xl hover:border-[#94a3b8] hover:text-[#1e293b] transition-colors"
                >
                  <Icon d={isFullscreen ? Icons.minimize : Icons.maximize} size={13} />
                  <span className="hidden sm:inline">{isFullscreen ? "Réduire" : "Plein écran"}</span>
                </button>
              </div>

              {/* Table scroll body */}
              <div className="flex-1 overflow-auto min-h-0">
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragStart={handleDragStart}
                  onDragEnd={handleDragEnd}
                >
                  <table className="w-full border-collapse" style={{ tableLayout: "fixed" }}>
                    <thead className="sticky top-0 z-20">
                      <tr>
                        <SortableContext items={colOrder} strategy={horizontalListSortingStrategy}>
                          {table.getFlatHeaders().map(header => (
                            <DraggableHeader
                              key={header.id}
                              header={header}
                              table={table}
                              onOpenFilterOverlay={openFilterPopover}
                            />
                          ))}
                        </SortableContext>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row, rowIdx) => {
                        const isSelected = row.getIsSelected();
                        return (
                          <tr
                            key={row.id}
                            className={`
                              group border-b border-[#e5edf5] transition-all duration-150
                              ${isSelected
                                ? "bg-linear-to-r from-[#dbeafe] to-[#eef2ff] border-l-2 border-l-[#2563eb]"
                                : rowIdx % 2 === 0
                                  ? "bg-white/70 hover:bg-white"
                                  : "bg-[#f8fafc]/70 hover:bg-white"
                              }
                            `}
                          >
                            {row.getVisibleCells().map(cell => (
                              <td
                                key={cell.id}
                                style={{ width: cell.column.getSize(), maxWidth: cell.column.getSize() }}
                                className="px-3 py-2.5 overflow-hidden text-ellipsis whitespace-nowrap align-middle border-r border-[#e2e8f0]/80 last:border-r-0"
                              >
                                {flexRender(cell.column.columnDef.cell, cell.getContext())}
                              </td>
                            ))}
                          </tr>
                        );
                      })}

                      {rows.length === 0 && (
                        <tr>
                          <td colSpan={columns.length} className="text-center py-16 text-[#64748b] text-sm">
                            Aucun résultat trouvé
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </DndContext>
              </div>

                {/* Pagination sticky bottom */}
                <div className="flex items-center justify-between px-4 py-3 bg-white/55 backdrop-blur-xl border-t border-white/70 shrink-0 flex-wrap gap-2">
                <div className="flex items-center gap-2 text-xs text-[#64748b]">
                  <span>Lignes par page:</span>
                  <select
                    value={table.getState().pagination.pageSize}
                    onChange={e => table.setPageSize(Number(e.target.value))}
                    className="bg-white border border-[#dbe5f0] rounded-md px-2 py-1 text-[#334155] focus:outline-none focus:border-[#2563eb] transition-colors"
                  >
                    {[10, 20, 30, 50].map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>

                <div className="flex items-center gap-1">
                  <button onClick={() => table.setPageIndex(0)} disabled={!table.getCanPreviousPage()}
                    className="p-1.5 rounded-md border border-[#dbe5f0] text-[#64748b] hover:border-[#94a3b8] hover:text-[#1e293b] disabled:opacity-30 disabled:cursor-not-allowed transition-colors">
                    <Icon d={Icons.chevronsLeft} size={14} />
                  </button>
                  <button onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}
                    className="p-1.5 rounded-md border border-[#dbe5f0] text-[#64748b] hover:border-[#94a3b8] hover:text-[#1e293b] disabled:opacity-30 disabled:cursor-not-allowed transition-colors">
                    <Icon d={Icons.chevronLeft} size={14} />
                  </button>

                  <span className="px-3 text-xs font-mono text-[#334155]">
                    {table.getState().pagination.pageIndex + 1} / {table.getPageCount()}
                  </span>

                  <button onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}
                    className="p-1.5 rounded-md border border-[#dbe5f0] text-[#64748b] hover:border-[#94a3b8] hover:text-[#1e293b] disabled:opacity-30 disabled:cursor-not-allowed transition-colors">
                    <Icon d={Icons.chevronRight} size={14} />
                  </button>
                  <button onClick={() => table.setPageIndex(table.getPageCount() - 1)} disabled={!table.getCanNextPage()}
                    className="p-1.5 rounded-md border border-[#dbe5f0] text-[#64748b] hover:border-[#94a3b8] hover:text-[#1e293b] disabled:opacity-30 disabled:cursor-not-allowed transition-colors">
                    <Icon d={Icons.chevronsRight} size={14} />
                  </button>
                </div>

                <div className="text-xs font-mono text-[#64748b]">
                  {table.getFilteredRowModel().rows.length} résultats
                  {selectedCount > 0 && <span className="text-[#3b82f6] ml-2">· {selectedCount} sélectionné{selectedCount > 1 ? "s" : ""}</span>}
                </div>
                </div>
              </div>
            </div>
          </div>

          {showFilters && (
            <div
              ref={filterPopoverRef}
              className={`fixed z-70 w-[220px] rounded-xl border border-[#dbe5f0] bg-white/95 backdrop-blur-xl shadow-[0_20px_50px_-30px_rgba(15,23,42,0.9)] p-1.5 ${
                filterPopoverPos.placement === "top" ? "origin-bottom" : "origin-top"
              }`}
              style={{ left: `${filterPopoverPos.x}px`, top: `${filterPopoverPos.y}px` }}
            >
              <div className="px-2 py-1.5 text-[11px] font-semibold text-[#64748b] border-b border-[#eef2f7] mb-1">
                {activeFilterLabel}
              </div>
              <button
                onClick={() => handleSortOverlay(false)}
                className="w-full text-left px-2.5 py-2 text-xs rounded-lg text-[#334155] hover:bg-[#eff6ff] hover:text-[#1d4ed8] transition-colors"
              >
                Tri A-Z
              </button>
              <button
                onClick={() => handleSortOverlay(true)}
                className="w-full text-left px-2.5 py-2 text-xs rounded-lg text-[#334155] hover:bg-[#eff6ff] hover:text-[#1d4ed8] transition-colors"
              >
                Tri Z-A
              </button>
              <button
                onClick={() => handleTextTransform("upper")}
                className="w-full text-left px-2.5 py-2 text-xs rounded-lg text-[#334155] hover:bg-[#eff6ff] hover:text-[#1d4ed8] transition-colors"
              >
                Uppercase
              </button>
              <button
                onClick={() => handleTextTransform("lower")}
                className="w-full text-left px-2.5 py-2 text-xs rounded-lg text-[#334155] hover:bg-[#eff6ff] hover:text-[#1d4ed8] transition-colors"
              >
                Lowercase
              </button>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
