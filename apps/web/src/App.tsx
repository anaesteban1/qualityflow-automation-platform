import {
	Activity,
	ArrowDownRight,
	ArrowUpRight,
	Bell,
	Bug,
	Check,
	ChevronDown,
	CircleHelp,
	ClipboardCheck,
	FolderKanban,
	LayoutDashboard,
	LoaderCircle,
	LogOut,
	Menu,
	Plus,
	Search,
	ShieldCheck,
	Users,
	X,
} from "lucide-react";
import {
	type FormEvent,
	type ReactNode,
	useCallback,
	useEffect,
	useMemo,
	useState,
} from "react";
import {
	Area,
	AreaChart,
	CartesianGrid,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from "recharts";

type User = {
	id: string;
	name: string;
	email: string;
	role: "ADMIN" | "QA" | "DEVELOPER";
};
type DirectoryUser = { id: string; name: string; role: User["role"] };
type Project = {
	id: string;
	name: string;
	key: string;
	description: string;
	status: string;
	startDate?: string;
	owner: { name: string };
	_count: { members: number; issues: number; testCases: number };
};
type Issue = {
	id: string;
	code: string;
	title: string;
	description: string;
	status: string;
	priority: string;
	severity: string;
	project: { id: string; key: string; name: string };
	assignee: { id: string; name: string } | null;
	reporter: { name: string };
};
type IssueDetails = Issue & {
	comments: {
		id: string;
		body: string;
		createdAt: string;
		author: { name: string };
	}[];
	history: {
		id: string;
		field: string;
		fromValue: string | null;
		toValue: string;
		createdAt: string;
		actor: { name: string };
	}[];
};
type TestCase = {
	id: string;
	code: string;
	title: string;
	expectedResult: string;
	priority: string;
	project: { key: string; name: string };
	_count: { executions: number };
};
type TestCaseDetails = TestCase & {
	preconditions: string;
	steps: {
		id: string;
		position: number;
		instruction: string;
		expected: string;
	}[];
	executions: {
		id: string;
		result: string;
		notes: string;
		executedAt: string;
		executor: { name: string };
		issue: { code: string } | null;
	}[];
};
type Metrics = {
	projects: number;
	openIssues: number;
	resolvedIssues: number;
	totalTestCases: number;
	passedExecutions: number;
	failedExecutions: number;
	successRate: number;
};
type ActivityItem = {
	id: string;
	summary: string;
	createdAt: string;
	actor: { name: string };
	project: { key: string } | null;
};
type ApiPage<T> = {
	items: T[];
	pagination: { page: number; pageSize: number; total: number; pages: number };
};

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
	const response = await fetch(`/api${path}`, {
		...init,
		credentials: "include",
		headers: { "Content-Type": "application/json", ...init.headers },
	});
	if (!response.ok) {
		const body = await response.json().catch(() => ({}));
		throw new Error(body.error ?? `Error ${response.status}`);
	}
	if (response.status === 204) return undefined as T;
	return response.json() as Promise<T>;
}

const roleLabel: Record<User["role"], string> = {
	ADMIN: "Administrador",
	QA: "QA",
	DEVELOPER: "Desarrollador",
};
const statusLabel: Record<string, string> = {
	OPEN: "Abierta",
	IN_PROGRESS: "En progreso",
	IN_REVIEW: "En revisión",
	RESOLVED: "Resuelta",
	CLOSED: "Cerrada",
	ACTIVE: "Activo",
	ARCHIVED: "Archivado",
	ON_HOLD: "En pausa",
	COMPLETED: "Completado",
};
const priorityLabel: Record<string, string> = {
	LOW: "Baja",
	MEDIUM: "Media",
	HIGH: "Alta",
	CRITICAL: "Crítica",
};

export default function App() {
	const [user, setUser] = useState<User | null>(null);
	const [booting, setBooting] = useState(true);
	const [page, setPage] = useState("dashboard");
	const [menuOpen, setMenuOpen] = useState(false);
	const [notice, setNotice] = useState("");
	const [refresh, setRefresh] = useState(0);
	const [search, setSearch] = useState("");
	const [modal, setModal] = useState<ReactNode>(null);

	useEffect(() => {
		api<{ user: User }>("/auth/me")
			.then((data) => setUser(data.user))
			.catch(() => setUser(null))
			.finally(() => setBooting(false));
	}, []);
	const flash = (message: string) => {
		setNotice(message);
		window.setTimeout(() => setNotice(""), 3200);
	};
	const reload = () => setRefresh((value) => value + 1);
	const logout = async () => {
		await api("/auth/logout", { method: "POST" }).catch(() => undefined);
		setUser(null);
	};
	if (booting)
		return (
			<div className="boot">
				<LoaderCircle className="spin" /> Cargando QualityFlow
			</div>
		);
	if (!user) return <AuthScreen onLogin={setUser} />;

	const nav = [
		{
			id: "dashboard",
			label: "Resumen",
			icon: LayoutDashboard,
			group: "Workspace",
		},
		{
			id: "projects",
			label: "Proyectos",
			icon: FolderKanban,
			group: "Workspace",
		},
		{ id: "issues", label: "Incidencias", icon: Bug, group: "Calidad" },
		{
			id: "tests",
			label: "Casos de prueba",
			icon: ClipboardCheck,
			group: "Calidad",
		},
		...(user.role === "ADMIN"
			? [
					{
						id: "users",
						label: "Usuarios",
						icon: Users,
						group: "Administración",
					},
				]
			: []),
	];

	return (
		<div className="app-frame">
			<aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
				<div className="brand">
					<span className="brand-icon">Q</span>
					<span>
						quality<span className="brand-light">flow</span>
						<small>QUALITY PLATFORM</small>
					</span>
					<button
						className="mobile-close"
						onClick={() => setMenuOpen(false)}
						aria-label="Cerrar menú"
					>
						<X size={18} />
					</button>
				</div>
				<div className="workspace-switch">
					<div className="workspace-avatar">Q</div>
					<div>
						<strong>QualityFlow</strong>
						<span>Workspace principal</span>
					</div>
					<ChevronDown size={15} />
				</div>
				<nav className="nav-list">
					{nav.map((item, index) => (
						<div key={item.id}>
							{(index === 0 || nav[index - 1]?.group !== item.group) && (
								<p className="nav-group">{item.group}</p>
							)}
							<button
								className={`nav-item ${page === item.id ? "active" : ""}`}
								onClick={() => {
									setPage(item.id);
									setSearch("");
									setMenuOpen(false);
								}}
							>
								<item.icon size={17} />
								<span>{item.label}</span>
								{item.id === "issues" && <span className="nav-count" />}
							</button>
						</div>
					))}
				</nav>
				<div className="sidebar-bottom">
					<div className="plan-box">
						<div className="plan-icon">
							<ShieldCheck size={17} />
						</div>
						<div>
							<b>Calidad en foco</b>
							<span>Los datos se actualizan al instante</span>
						</div>
					</div>
					<button className="nav-item">
						<CircleHelp size={17} />
						<span>Centro de ayuda</span>
					</button>
					<div className="user-chip">
						<div className="avatar">{initials(user.name)}</div>
						<div className="user-info">
							<b>{user.name}</b>
							<span>{roleLabel[user.role]}</span>
						</div>
						<button
							aria-label="Cerrar sesión"
							title="Cerrar sesión"
							onClick={logout}
						>
							<LogOut size={16} />
						</button>
					</div>
				</div>
			</aside>
			{menuOpen && (
				<button
					className="scrim"
					aria-label="Cerrar menú"
					onClick={() => setMenuOpen(false)}
				/>
			)}
			<main className="main-area">
				<header className="topbar">
					<button
						className="mobile-menu"
						onClick={() => setMenuOpen(true)}
						aria-label="Abrir menú"
					>
						<Menu size={19} />
					</button>
					<div className="breadcrumbs">
						<span>Workspace</span>
						<b>/</b>
						<strong>
							{nav.find((item) => item.id === page)?.label ?? "Resumen"}
						</strong>
					</div>
					<div className="top-actions">
						<label className="global-search">
							<Search size={15} />
							<input
								placeholder="Buscar en QualityFlow"
								value={search}
								onChange={(e) => setSearch(e.target.value)}
							/>
							<kbd>⌘ K</kbd>
						</label>
						<button
							className="icon-button notification"
							aria-label="Notificaciones"
						>
							<Bell size={17} />
							<i />
						</button>
						<div className="top-avatar">{initials(user.name)}</div>
					</div>
				</header>
				<div className="page-content">
					{page === "dashboard" && (
						<Dashboard user={user} refresh={refresh} onNavigate={setPage} />
					)}
					{page === "projects" && (
						<Projects
							refresh={refresh}
							search={search}
							isAdmin={user.role === "ADMIN"}
							onRefresh={reload}
							onNotice={flash}
							onEdit={(project) =>
								setModal(
									<ProjectEditForm
										project={project}
										onClose={() => setModal(null)}
										onDone={() => {
											setModal(null);
											reload();
											flash("Proyecto actualizado.");
										}}
									/>,
								)
							}
							onCreate={() =>
								setModal(
									<ProjectForm
										onClose={() => setModal(null)}
										onDone={() => {
											setModal(null);
											reload();
											flash("Proyecto creado correctamente.");
										}}
									/>,
								)
							}
						/>
					)}
					{page === "issues" && (
						<Issues
							refresh={refresh}
							search={search}
							onNotice={flash}
							onView={(id) =>
								setModal(
									<IssueDetailsModal
										issueId={id}
										onClose={() => setModal(null)}
										onUpdated={reload}
										onNotice={flash}
									/>,
								)
							}
							onCreate={() =>
								setModal(
									<IssueForm
										onClose={() => setModal(null)}
										onDone={() => {
											setModal(null);
											reload();
											flash("Incidencia registrada.");
										}}
									/>,
								)
							}
						/>
					)}
					{page === "tests" && (
						<TestCases
							refresh={refresh}
							search={search}
							onNotice={flash}
							onView={(id) =>
								setModal(
									<TestDetailsModal
										testCaseId={id}
										onClose={() => setModal(null)}
									/>,
								)
							}
							onCreate={() =>
								setModal(
									<TestForm
										onClose={() => setModal(null)}
										onDone={() => {
											setModal(null);
											reload();
											flash("Caso de prueba creado.");
										}}
									/>,
								)
							}
						/>
					)}
					{page === "users" && user.role === "ADMIN" && (
						<UsersPage refresh={refresh} search={search} onNotice={flash} />
					)}
				</div>
			</main>
			{notice && (
				<div className="toast">
					<span>
						<Check size={15} />
					</span>
					{notice}
				</div>
			)}
			{modal}
		</div>
	);
}

function initials(name: string) {
	return name
		.split(/\s+/)
		.slice(0, 2)
		.map((part) => part[0]?.toUpperCase())
		.join("");
}
function AuthScreen({ onLogin }: { onLogin: (user: User) => void }) {
	const [register, setRegister] = useState(false);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setBusy(true);
		setError("");
		const data = Object.fromEntries(new FormData(event.currentTarget));
		try {
			const response = await api<{ user: User }>(
				`/auth/${register ? "register" : "login"}`,
				{ method: "POST", body: JSON.stringify(data) },
			);
			onLogin(response.user);
		} catch (err) {
			setError(
				err instanceof Error ? err.message : "No se pudo iniciar sesión.",
			);
		} finally {
			setBusy(false);
		}
	}
	return (
		<div className="auth-page">
			<div className="auth-decoration">
				<div className="auth-orbit orbit-one" />
				<div className="auth-orbit orbit-two" />
				<div className="auth-grid" />
				<div className="auth-promo">
					<div className="brand-icon large">Q</div>
					<p className="eyebrow">SOFTWARE QUALITY MANAGEMENT</p>
					<h1>
						Calidad que
						<br />
						avanza contigo.
					</h1>
					<p>
						Proyectos, pruebas e incidencias en un solo lugar para que el equipo
						entregue con confianza.
					</p>
					<div className="auth-proof">
						<div className="proof-avatars">
							<span>AM</span>
							<span>JL</span>
							<span>CF</span>
							<span>+8</span>
						</div>
						<div>
							<b>Un equipo. Una visión.</b>
							<small>Calidad en cada entrega.</small>
						</div>
					</div>
				</div>
				<div className="auth-footer">
					QUALITYFLOW <span>·</span> CONTROL DE CALIDAD DE SOFTWARE
				</div>
			</div>
			<div className="auth-panel">
				<div className="auth-card">
					<div className="auth-mobile-brand">
						<span className="brand-icon">Q</span>
						<b>qualityflow</b>
					</div>
					<p className="eyebrow">TU WORKSPACE TE ESPERA</p>
					<h2>{register ? "Crea tu cuenta" : "Qué bueno verte"}</h2>
					<p className="auth-sub">
						{register
							? "Completa tus datos para comenzar."
							: "Ingresa tus datos para continuar."}
					</p>
					<form onSubmit={submit} className="form-stack">
						{register && (
							<Field label="Nombre completo">
								<input
									name="name"
									placeholder="Ej. Ana Esteban"
									minLength={2}
									maxLength={80}
									required
								/>
							</Field>
						)}
						<Field label="Correo electrónico">
							<input
								type="email"
								name="email"
								placeholder="nombre@equipo.com"
								autoComplete="email"
								required
							/>
						</Field>
						<Field label="Contraseña">
							<input
								type="password"
								name="password"
								placeholder="Mínimo 8 caracteres"
								minLength={8}
								maxLength={128}
								autoComplete={register ? "new-password" : "current-password"}
								required
							/>
						</Field>
						{error && <p className="form-error">{error}</p>}
						<button className="primary-button full" disabled={busy}>
							{busy && <LoaderCircle className="spin" size={16} />}{" "}
							{register ? "Crear cuenta" : "Iniciar sesión"} <span>→</span>
						</button>
					</form>
					<div className="auth-switch">
						{register
							? "¿Ya tienes una cuenta?"
							: "¿Primera vez en QualityFlow?"}{" "}
						<button
							onClick={() => {
								setRegister(!register);
								setError("");
							}}
						>
							{register ? "Inicia sesión" : "Crea una cuenta"}
						</button>
					</div>
					<div className="auth-security">
						<ShieldCheck size={15} /> Conexión segura y cifrada
					</div>
				</div>
				<div className="auth-copyright">
					© 2026 QualityFlow <span>·</span> Plataforma de gestión de calidad
				</div>
			</div>
		</div>
	);
}

function Dashboard({
	user,
	refresh,
	onNavigate,
}: {
	user: User;
	refresh: number;
	onNavigate: (page: string) => void;
}) {
	const [data, setData] = useState<{
		metrics: Metrics;
		severity: { severity: string; count: number }[];
		trend: { date: string; passed: number; failed: number }[];
		activity: ActivityItem[];
	} | null>(null);
	const [error, setError] = useState("");
	useEffect(() => {
		api<typeof data>("/dashboard")
			.then((result) => setData(result))
			.catch((err) => setError(err.message));
	}, [refresh]);
	const m = data?.metrics;
	return (
		<>
			<PageHeading
				eyebrow="VISTA GENERAL"
				title={`Buenos días, ${user.name.split(" ")[0]}`}
				description="Aquí tienes el estado de calidad de tus proyectos."
				action={
					<button
						className="primary-button"
						onClick={() => onNavigate("projects")}
					>
						<Plus size={16} /> Nuevo proyecto
					</button>
				}
			/>
			{error && <ErrorBanner message={error} />}
			{!data && !error ? (
				<Loading />
			) : (
				<>
					<div className="stats-grid">
						<StatCard
							label="Proyectos activos"
							value={m?.projects ?? 0}
							icon={<FolderKanban size={18} />}
							tone="blue"
							trend="En tu workspace"
						/>
						<StatCard
							label="Incidencias abiertas"
							value={m?.openIssues ?? 0}
							icon={<Bug size={18} />}
							tone="orange"
							trend={`${m?.resolvedIssues ?? 0} resueltas`}
							invert
						/>
						<StatCard
							label="Casos de prueba"
							value={m?.totalTestCases ?? 0}
							icon={<ClipboardCheck size={18} />}
							tone="violet"
							trend="Casos documentados"
						/>
						<StatCard
							label="Tasa de aprobación"
							value={`${m?.successRate ?? 0}%`}
							icon={<Activity size={18} />}
							tone="green"
							trend={`${m?.passedExecutions ?? 0} aprobadas · ${m?.failedExecutions ?? 0} fallidas`}
						/>
					</div>
					<div className="dashboard-grid">
						<section className="panel chart-panel">
							<div className="panel-head">
								<div>
									<h3>Tendencia de ejecuciones</h3>
									<p>Resultados registrados · últimos 30 días</p>
								</div>
								<div className="chart-legend">
									<i className="legend-pass" /> Aprobadas{" "}
									<i className="legend-fail" /> Fallidas
								</div>
							</div>
							{data!.trend.some((d) => d.passed + d.failed > 0) ? (
								<div className="chart-wrap">
									<ResponsiveContainer width="100%" height="100%">
										<AreaChart
											data={data!.trend}
											margin={{ top: 10, right: 8, left: -20, bottom: 0 }}
										>
											<defs>
												<linearGradient
													id="passGradient"
													x1="0"
													y1="0"
													x2="0"
													y2="1"
												>
													<stop
														offset="0%"
														stopColor="#36b98b"
														stopOpacity={0.18}
													/>
													<stop
														offset="100%"
														stopColor="#36b98b"
														stopOpacity={0}
													/>
												</linearGradient>
												<linearGradient
													id="failGradient"
													x1="0"
													y1="0"
													x2="0"
													y2="1"
												>
													<stop
														offset="0%"
														stopColor="#ef6d68"
														stopOpacity={0.13}
													/>
													<stop
														offset="100%"
														stopColor="#ef6d68"
														stopOpacity={0}
													/>
												</linearGradient>
											</defs>
											<CartesianGrid stroke="#edf0f5" vertical={false} />
											<XAxis
												dataKey="date"
												tickFormatter={(v) =>
													new Date(v).toLocaleDateString("es", {
														day: "numeric",
														month: "short",
													})
												}
												tickLine={false}
												axisLine={false}
												tick={{ fill: "#8b94a5", fontSize: 11 }}
												interval={6}
											/>
											<YAxis
												tickLine={false}
												axisLine={false}
												tick={{ fill: "#8b94a5", fontSize: 11 }}
												allowDecimals={false}
											/>
											<Tooltip
												labelFormatter={(v) =>
													new Date(String(v)).toLocaleDateString("es", {
														day: "numeric",
														month: "long",
													})
												}
												contentStyle={{
													border: "1px solid #e8ebf2",
													borderRadius: 10,
													fontSize: 12,
												}}
											/>
											<Area
												type="monotone"
												dataKey="passed"
												name="Aprobadas"
												stroke="#35b786"
												strokeWidth={2.5}
												fill="url(#passGradient)"
											/>
											<Area
												type="monotone"
												dataKey="failed"
												name="Fallidas"
												stroke="#ec716c"
												strokeWidth={2}
												fill="url(#failGradient)"
											/>
										</AreaChart>
									</ResponsiveContainer>
								</div>
							) : (
								<EmptyChart />
							)}
						</section>
						<section className="panel severity-panel">
							<div className="panel-head">
								<div>
									<h3>Incidencias por severidad</h3>
									<p>Incidencias activas</p>
								</div>
								<button
									className="text-link"
									onClick={() => onNavigate("issues")}
								>
									Ver todas ↗
								</button>
							</div>
							<div className="severity-list">
								{["CRITICAL", "HIGH", "MEDIUM", "LOW"].map((level) => {
									const count =
										data!.severity.find((item) => item.severity === level)
											?.count ?? 0;
									const total = data!.severity.reduce(
										(sum, item) => sum + item.count,
										0,
									);
									return (
										<div className="severity-row" key={level}>
											<span className={`severity-dot ${level.toLowerCase()}`} />
											<span className="severity-name">
												{priorityLabel[level] ?? level}
											</span>
											<div className="severity-track">
												<i
													className={`severity-fill ${level.toLowerCase()}`}
													style={{
														width: `${total ? (count / total) * 100 : 0}%`,
													}}
												/>
											</div>
											<b>{count}</b>
										</div>
									);
								})}
							</div>
							<button
								className="outline-button full"
								onClick={() => onNavigate("issues")}
							>
								<Bug size={15} /> Revisar incidencias
							</button>
						</section>
					</div>
					<section className="panel activity-panel">
						<div className="panel-head">
							<div>
								<h3>Actividad reciente</h3>
								<p>Últimos cambios del equipo</p>
							</div>
							<button
								className="text-link"
								onClick={() => onNavigate("projects")}
							>
								Ver proyectos ↗
							</button>
						</div>
						{data!.activity.length ? (
							<div className="activity-list">
								{data!.activity.map((item) => (
									<div className="activity-row" key={item.id}>
										<div className="activity-icon">
											<Activity size={15} />
										</div>
										<div className="activity-copy">
											<p>{item.summary}</p>
											<span>
												{item.actor.name}
												{item.project ? ` · ${item.project.key}` : ""}
											</span>
										</div>
										<time>{timeAgo(item.createdAt)}</time>
									</div>
								))}
							</div>
						) : (
							<EmptyState
								title="Aún no hay actividad"
								text="Cuando el equipo cree proyectos o registre resultados, aparecerán aquí."
							/>
						)}
					</section>
				</>
			)}
		</>
	);
}

function StatCard({
	label,
	value,
	icon,
	tone,
	trend,
	invert,
}: {
	label: string;
	value: string | number;
	icon: ReactNode;
	tone: string;
	trend: string;
	invert?: boolean;
}) {
	return (
		<article className="stat-card">
			<div className={`stat-icon ${tone}`}>{icon}</div>
			<span className="stat-label">{label}</span>
			<b className="stat-value">{value}</b>
			<div className="stat-trend">
				{invert ? <ArrowDownRight size={14} /> : <ArrowUpRight size={14} />}
				<span>{trend}</span>
			</div>
		</article>
	);
}
function Projects({
	refresh,
	search,
	isAdmin,
	onRefresh,
	onNotice,
	onCreate,
	onEdit,
}: {
	refresh: number;
	search: string;
	isAdmin: boolean;
	onRefresh: () => void;
	onNotice: (message: string) => void;
	onCreate: () => void;
	onEdit: (project: Project) => void;
}) {
	const [items, setItems] = useState<Project[]>([]);
	const [page, setPage] = useState(1);
	const [pageInfo, setPageInfo] = useState<ApiPage<Project>["pagination"]>();
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");
	const [statusFilter, setStatusFilter] = useState("");
	const load = useCallback(() => {
		setLoading(true);
		const params = new URLSearchParams({
			search,
			page: String(page),
			pageSize: "9",
		});
		if (statusFilter) params.set("status", statusFilter);
		api<ApiPage<Project>>(`/projects?${params}`)
			.then((r) => {
				setItems(r.items);
				setPageInfo(r.pagination);
				setError("");
			})
			.catch((e) => setError(e.message))
			.finally(() => setLoading(false));
	}, [search, statusFilter, page]);
	useEffect(() => setPage(1), [search, statusFilter]);
	useEffect(() => {
		load();
	}, [refresh, load]);
	async function addMember(project: Project) {
		const email = window.prompt(`Correo del integrante para ${project.name}`);
		if (!email) return;
		try {
			await api(`/projects/${project.id}/members`, {
				method: "POST",
				body: JSON.stringify({ email, role: "DEVELOPER" }),
			});
			onNotice("Integrante asignado al proyecto.");
			onRefresh();
		} catch (e) {
			onNotice(e instanceof Error ? e.message : "No se pudo asignar.");
		}
	}
	async function archiveProject(project: Project) {
		if (!window.confirm(`¿Archivar el proyecto ${project.name}?`)) return;
		try {
			await api(`/projects/${project.id}`, { method: "DELETE" });
			onNotice("Proyecto archivado.");
			onRefresh();
		} catch (error) {
			onNotice(error instanceof Error ? error.message : "No se pudo archivar.");
		}
	}
	return (
		<>
			<PageHeading
				eyebrow="WORKSPACE"
				title="Proyectos"
				description="Organiza el trabajo y revisa el estado de cada iniciativa."
				action={
					<button className="primary-button" onClick={onCreate}>
						<Plus size={16} /> Crear proyecto
					</button>
				}
			/>
			{error && <ErrorBanner message={error} />}
			<div className="list-toolbar">
				<span>{pageInfo?.total ?? items.length} proyectos</span>
				<select
					className="select-filter"
					value={statusFilter}
					onChange={(event) => setStatusFilter(event.target.value)}
				>
					<option value="">Todos los estados</option>
					{Object.entries(statusLabel)
						.filter(([key]) =>
							["ACTIVE", "ON_HOLD", "COMPLETED", "ARCHIVED"].includes(key),
						)
						.map(([key, label]) => (
							<option value={key} key={key}>
								{label}
							</option>
						))}
				</select>
			</div>
			{loading ? (
				<Loading />
			) : items.length ? (
				<>
					<div className="project-grid">
						{items.map((project, index) => (
							<article className="project-card" key={project.id}>
								<div className="project-card-top">
									<span className={`project-symbol color-${index % 5}`}>
										{project.key.slice(0, 1)}
									</span>
									<button
										className="more-button"
										title="Asignar integrante"
										onClick={() => addMember(project)}
									>
										···
									</button>
								</div>
								<div className="project-key">
									{project.key}{" "}
									<span className="project-status">
										<i /> {statusLabel[project.status] ?? project.status}
									</span>
								</div>
								<h3>{project.name}</h3>
								<p>
									{project.description ||
										"Sin descripción. Añade contexto para el equipo."}
								</p>
								<div className="project-meter">
									<div>
										<span>Actividad del proyecto</span>
										<b>{project._count.issues + project._count.testCases}</b>
									</div>
									<i>
										<span
											style={{
												width: `${Math.min(100, (project._count.issues + project._count.testCases) * 7)}%`,
											}}
										/>
									</i>
								</div>
								<div className="project-footer">
									<span>
										<Users size={14} />
										{project._count.members} miembros
									</span>
									<span>
										<Bug size={14} />
										{project._count.issues} incidencias
									</span>
									<span>
										<ClipboardCheck size={14} />
										{project._count.testCases} pruebas
									</span>
									<button
										className="project-manage"
										title="Editar proyecto"
										onClick={() => onEdit(project)}
									>
										Editar
									</button>
									{isAdmin && (
										<button
											className="project-manage archive"
											title="Archivar proyecto"
											onClick={() => archiveProject(project)}
										>
											Archivar
										</button>
									)}
								</div>
							</article>
						))}
					</div>
					{pageInfo && (
						<PageControls
							page={pageInfo.page}
							pages={pageInfo.pages}
							onPage={setPage}
						/>
					)}
				</>
			) : (
				<EmptyState
					title="Crea tu primer proyecto"
					text="Los proyectos agrupan incidencias, casos de prueba y actividad del equipo."
					action={
						<button className="primary-button" onClick={onCreate}>
							<Plus size={16} /> Crear proyecto
						</button>
					}
				/>
			)}
		</>
	);
}

function Issues({
	refresh,
	search,
	onNotice,
	onCreate,
	onView,
}: {
	refresh: number;
	search: string;
	onNotice: (message: string) => void;
	onCreate: () => void;
	onView: (issueId: string) => void;
}) {
	const [data, setData] = useState<ApiPage<Issue> | null>(null);
	const [loading, setLoading] = useState(true);
	const [status, setStatus] = useState("");
	const [projectFilter, setProjectFilter] = useState("");
	const [priorityFilter, setPriorityFilter] = useState("");
	const [assigneeFilter, setAssigneeFilter] = useState("");
	const [page, setPage] = useState(1);
	const [projects, setProjects] = useState<Project[]>([]);
	const [directory, setDirectory] = useState<DirectoryUser[]>([]);
	const [error, setError] = useState("");
	useEffect(() => {
		api<ApiPage<Project>>("/projects?pageSize=100")
			.then((result) => setProjects(result.items))
			.catch(() => {});
	}, []);
	useEffect(() => {
		const query = projectFilter
			? `?projectId=${encodeURIComponent(projectFilter)}`
			: "";
		api<{ items: DirectoryUser[] }>(`/users/directory${query}`)
			.then((result) => setDirectory(result.items))
			.catch(() => setDirectory([]));
	}, [projectFilter]);
	useEffect(() => {
		setLoading(true);
		const params = new URLSearchParams({
			page: String(page),
			pageSize: "20",
			search,
		});
		if (status) params.set("status", status);
		if (projectFilter) params.set("projectId", projectFilter);
		if (priorityFilter) params.set("priority", priorityFilter);
		if (assigneeFilter) params.set("assigneeId", assigneeFilter);
		api<ApiPage<Issue>>(`/issues?${params}`)
			.then((r) => {
				setData(r);
				setError("");
			})
			.catch((e) => setError(e.message))
			.finally(() => setLoading(false));
	}, [
		refresh,
		status,
		projectFilter,
		priorityFilter,
		assigneeFilter,
		search,
		page,
	]);
	useEffect(
		() => setPage(1),
		[status, projectFilter, priorityFilter, assigneeFilter, search],
	);
	const filtered = useMemo(
		() =>
			(data?.items ?? []).filter((i) =>
				`${i.code} ${i.title} ${i.project.name}`
					.toLowerCase()
					.includes(search.toLowerCase()),
			),
		[data, search],
	);
	async function nextStatus(issue: Issue) {
		const next: Record<string, string> = {
			OPEN: "IN_PROGRESS",
			IN_PROGRESS: "IN_REVIEW",
			IN_REVIEW: "RESOLVED",
			RESOLVED: "CLOSED",
			CLOSED: "OPEN",
		};
		const target = next[issue.status];
		if (!target) return;
		try {
			await api(`/issues/${issue.id}/status`, {
				method: "PATCH",
				body: JSON.stringify({ status: target }),
			});
			onNotice(`Estado actualizado: ${statusLabel[target]}.`);
			const params = new URLSearchParams({
				page: String(page),
				pageSize: "20",
				search,
			});
			if (status) params.set("status", status);
			if (projectFilter) params.set("projectId", projectFilter);
			if (priorityFilter) params.set("priority", priorityFilter);
			if (assigneeFilter) params.set("assigneeId", assigneeFilter);
			const result = await api<ApiPage<Issue>>(`/issues?${params}`);
			setData(result);
		} catch (e) {
			onNotice(
				e instanceof Error ? e.message : "No se pudo cambiar el estado.",
			);
		}
	}
	return (
		<>
			<PageHeading
				eyebrow="SEGUIMIENTO"
				title="Incidencias"
				description="Registra defectos, asigna responsables y sigue su resolución."
				action={
					<button className="primary-button" onClick={onCreate}>
						<Plus size={16} /> Nueva incidencia
					</button>
				}
			/>
			{error && <ErrorBanner message={error} />}
			<div className="list-toolbar">
				<span>{data?.pagination.total ?? 0} incidencias</span>
				<div className="filter-group">
					<select
						aria-label="Filtrar por proyecto"
						className="select-filter"
						value={projectFilter}
						onChange={(event) => {
							setProjectFilter(event.target.value);
							setAssigneeFilter("");
						}}
					>
						<option value="">Todos los proyectos</option>
						{projects.map((project) => (
							<option key={project.id} value={project.id}>
								{project.key}
							</option>
						))}
					</select>
					<select
						aria-label="Filtrar por prioridad"
						className="select-filter"
						value={priorityFilter}
						onChange={(event) => setPriorityFilter(event.target.value)}
					>
						<option value="">Todas las prioridades</option>
						{Object.entries(priorityLabel).map(([key, label]) => (
							<option value={key} key={key}>
								{label}
							</option>
						))}
					</select>
					<select
						aria-label="Filtrar por responsable"
						className="select-filter"
						value={assigneeFilter}
						onChange={(event) => setAssigneeFilter(event.target.value)}
					>
						<option value="">Todos los responsables</option>
						{directory.map((person) => (
							<option value={person.id} key={person.id}>
								{person.name}
							</option>
						))}
					</select>
					<select
						aria-label="Filtrar por estado"
						className="select-filter"
						value={status}
						onChange={(e) => setStatus(e.target.value)}
					>
						<option value="">Todos los estados</option>
						{Object.entries(statusLabel)
							.filter(([key]) =>
								[
									"OPEN",
									"IN_PROGRESS",
									"IN_REVIEW",
									"RESOLVED",
									"CLOSED",
								].includes(key),
							)
							.map(([key, label]) => (
								<option key={key} value={key}>
									{label}
								</option>
							))}
					</select>
				</div>
			</div>
			<div className="panel table-panel">
				<div className="table-scroll">
					<table>
						<thead>
							<tr>
								<th>Incidencia</th>
								<th>Proyecto</th>
								<th>Prioridad</th>
								<th>Severidad</th>
								<th>Responsable</th>
								<th>Estado</th>
								<th />
							</tr>
						</thead>
						<tbody>
							{loading ? (
								<tr>
									<td colSpan={7}>
										<Loading />
									</td>
								</tr>
							) : (
								filtered.map((issue) => (
									<tr key={issue.id}>
										<td>
											<div className="issue-cell">
												<span className="issue-mark">
													<Bug size={14} />
												</span>
												<button
													className="issue-open"
													onClick={() => onView(issue.id)}
												>
													<b>{issue.title}</b>
													<small>{issue.code}</small>
												</button>
											</div>
										</td>
										<td>
											<span className="project-pill">{issue.project.key}</span>
										</td>
										<td>
											<span
												className={`priority-pill ${issue.priority.toLowerCase()}`}
											>
												<i />
												{priorityLabel[issue.priority]}
											</span>
										</td>
										<td>{priorityLabel[issue.severity]}</td>
										<td>
											<span className="assignee">
												{issue.assignee ? (
													<>
														<span className="mini-avatar">
															{initials(issue.assignee.name)}
														</span>
														{issue.assignee.name}
													</>
												) : (
													<em>Sin asignar</em>
												)}
											</span>
										</td>
										<td>
											<span
												className={`status-pill ${issue.status.toLowerCase()}`}
											>
												{statusLabel[issue.status]}
											</span>
										</td>
										<td>
											<button
												className="row-action"
												title="Avanzar estado"
												onClick={() => nextStatus(issue)}
											>
												→
											</button>
										</td>
									</tr>
								))
							)}
							{!loading && filtered.length === 0 && (
								<tr>
									<td colSpan={7}>
										<EmptyState
											title="No hay incidencias"
											text="Registra una incidencia o cambia los filtros."
										/>
									</td>
								</tr>
							)}
						</tbody>
					</table>
				</div>
			</div>
			{data && (
				<PageControls
					page={data.pagination.page}
					pages={data.pagination.pages}
					onPage={setPage}
				/>
			)}
		</>
	);
}

function TestCases({
	refresh,
	search,
	onNotice,
	onCreate,
	onView,
}: {
	refresh: number;
	search: string;
	onNotice: (message: string) => void;
	onCreate: () => void;
	onView: (testCaseId: string) => void;
}) {
	const [items, setItems] = useState<TestCase[]>([]);
	const [loading, setLoading] = useState(true);
	const [running, setRunning] = useState("");
	const [error, setError] = useState("");
	const load = useCallback(() => {
		setLoading(true);
		api<ApiPage<TestCase>>("/test-cases?pageSize=100")
			.then((r) => {
				setItems(r.items);
				setError("");
			})
			.catch((e) => setError(e.message))
			.finally(() => setLoading(false));
	}, []);
	useEffect(() => {
		load();
	}, [load, refresh]);
	const filtered = items.filter((test) =>
		`${test.code} ${test.title} ${test.project.name}`
			.toLowerCase()
			.includes(search.toLowerCase()),
	);
	async function execute(
		test: TestCase,
		result: "PASSED" | "FAILED" | "BLOCKED",
	) {
		setRunning(test.id);
		const notes =
			window.prompt(
				`Notas para la ejecución de ${test.code} (opcional):`,
				"",
			) ?? "";
		try {
			await api(`/test-cases/${test.id}/executions`, {
				method: "POST",
				body: JSON.stringify({ result, notes }),
			});
			onNotice(
				`Ejecución registrada: ${result === "PASSED" ? "aprobada" : result === "FAILED" ? "fallida" : "bloqueada"}.`,
			);
			load();
		} catch (e) {
			onNotice(e instanceof Error ? e.message : "No se pudo registrar.");
		} finally {
			setRunning("");
		}
	}
	return (
		<>
			<PageHeading
				eyebrow="VALIDACIÓN"
				title="Casos de prueba"
				description="Documenta escenarios y registra ejecuciones reales."
				action={
					<button className="primary-button" onClick={onCreate}>
						<Plus size={16} /> Nuevo caso
					</button>
				}
			/>
			{error && <ErrorBanner message={error} />}
			<div className="list-toolbar">
				<span>{items.length} casos documentados</span>
				<span className="quiet-label">
					<Check size={14} /> Cada resultado queda en el historial
				</span>
			</div>
			{loading ? (
				<Loading />
			) : filtered.length ? (
				<div className="test-list">
					{filtered.map((test) => (
						<article className="test-card" key={test.id}>
							<div className="test-icon">
								<ClipboardCheck size={19} />
							</div>
							<div className="test-main">
								<div className="test-meta">
									<span>{test.code}</span>
									<span className="meta-dot">·</span>
									<span>{test.project.key}</span>
								</div>
								<h3>{test.title}</h3>
								<p>{test.expectedResult}</p>
								<button
									className="test-history-link"
									onClick={() => onView(test.id)}
								>
									Ver pasos e historial ↗
								</button>
								<div className="test-card-foot">
									<span
										className={`priority-pill ${test.priority.toLowerCase()}`}
									>
										<i />
										{priorityLabel[test.priority]} prioridad
									</span>
									<span className="test-runs">
										<Activity size={14} />
										{test._count.executions} ejecuciones
									</span>
								</div>
							</div>
							<div className="execution-actions">
								<span>Registrar resultado</span>
								<div>
									<button
										className="run-pass"
										disabled={running === test.id}
										title="Aprobado"
										onClick={() => execute(test, "PASSED")}
									>
										<Check size={15} />
									</button>
									<button
										className="run-fail"
										disabled={running === test.id}
										title="Fallido"
										onClick={() => execute(test, "FAILED")}
									>
										<X size={15} />
									</button>
									<button
										className="run-block"
										disabled={running === test.id}
										title="Bloqueado"
										onClick={() => execute(test, "BLOCKED")}
									>
										Ⅱ
									</button>
								</div>
							</div>
						</article>
					))}
				</div>
			) : (
				<EmptyState
					title="Prepara tu primer caso"
					text="Define precondiciones, pasos y el resultado esperado para validar tu producto."
					action={
						<button className="primary-button" onClick={onCreate}>
							<Plus size={16} /> Crear caso de prueba
						</button>
					}
				/>
			)}
		</>
	);
}

function UsersPage({
	refresh,
	search,
	onNotice,
}: {
	refresh: number;
	search: string;
	onNotice: (message: string) => void;
}) {
	const [items, setItems] = useState<
		{
			id: string;
			name: string;
			email: string;
			role: User["role"];
			active: boolean;
			_count: { memberships: number };
		}[]
	>([]);
	useEffect(() => {
		api<ApiPage<(typeof items)[number]>>("/users?pageSize=100")
			.then((r) => setItems(r.items))
			.catch((e) => onNotice(e.message));
	}, [refresh]);
	const visible = items.filter((u) =>
		`${u.name} ${u.email}`.toLowerCase().includes(search.toLowerCase()),
	);
	async function update(id: string, body: object) {
		try {
			const r = await api<{ user: (typeof items)[number] }>(
				`/users/${id}/${"role" in body ? "role" : "active"}`,
				{ method: "PATCH", body: JSON.stringify(body) },
			);
			setItems(
				items.map((user) => (user.id === id ? { ...user, ...r.user } : user)),
			);
			onNotice("Permisos actualizados.");
		} catch (e) {
			onNotice(e instanceof Error ? e.message : "No se pudo actualizar.");
		}
	}
	return (
		<>
			<PageHeading
				eyebrow="ADMINISTRACIÓN"
				title="Usuarios y accesos"
				description="Administra roles y el acceso a la plataforma."
			/>
			<div className="panel table-panel">
				<div className="table-scroll">
					<table>
						<thead>
							<tr>
								<th>Usuario</th>
								<th>Rol</th>
								<th>Proyectos</th>
								<th>Acceso</th>
							</tr>
						</thead>
						<tbody>
							{visible.map((u) => (
								<tr key={u.id}>
									<td>
										<div className="user-table">
											<span className="mini-avatar">{initials(u.name)}</span>
											<span>
												<b>{u.name}</b>
												<small>{u.email}</small>
											</span>
										</div>
									</td>
									<td>
										<select
											className="role-select"
											value={u.role}
											onChange={(e) => update(u.id, { role: e.target.value })}
										>
											{Object.entries(roleLabel).map(([key, label]) => (
												<option value={key} key={key}>
													{label}
												</option>
											))}
										</select>
									</td>
									<td>{u._count.memberships}</td>
									<td>
										<button
											className={`access-pill ${u.active ? "enabled" : "disabled"}`}
											onClick={() => update(u.id, { active: !u.active })}
										>
											<i />
											{u.active ? "Activo" : "Desactivado"}
										</button>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</div>
		</>
	);
}

function ProjectForm({
	onClose,
	onDone,
}: {
	onClose: () => void;
	onDone: () => void;
}) {
	return (
		<Modal
			title="Crear proyecto"
			subtitle="Crea un espacio para organizar el trabajo de calidad."
			onClose={onClose}
		>
			<Form
				onSubmit={async (values) => {
					await api("/projects", {
						method: "POST",
						body: JSON.stringify(values),
					});
					onDone();
				}}
				submitLabel="Crear proyecto"
			>
				<Field label="Nombre del proyecto">
					<input
						name="name"
						placeholder="Ej. Portal de clientes"
						required
						minLength={2}
					/>
				</Field>
				<Field label="Clave del proyecto">
					<input
						name="key"
						placeholder="Ej. PORTAL"
						required
						minLength={2}
						maxLength={10}
						pattern="[A-Za-z][A-Za-z0-9]+"
					/>
					<small>2–10 caracteres, empieza con una letra.</small>
				</Field>
				<Field label="Descripción">
					<textarea
						name="description"
						placeholder="¿Qué está construyendo el equipo?"
						rows={3}
					/>
				</Field>
				<Field label="Fecha de inicio">
					<input
						type="date"
						name="startDate"
						defaultValue={new Date().toISOString().slice(0, 10)}
					/>
				</Field>
			</Form>
		</Modal>
	);
}

function ProjectEditForm({
	project,
	onClose,
	onDone,
}: {
	project: Project;
	onClose: () => void;
	onDone: () => void;
}) {
	return (
		<Modal
			title="Editar proyecto"
			subtitle="Actualiza los detalles del espacio de trabajo."
			onClose={onClose}
		>
			<Form
				onSubmit={async (values) => {
					await api(`/projects/${project.id}`, {
						method: "PATCH",
						body: JSON.stringify(values),
					});
					onDone();
				}}
				submitLabel="Guardar cambios"
			>
				<Field label="Nombre del proyecto">
					<input
						name="name"
						defaultValue={project.name}
						required
						minLength={2}
					/>
				</Field>
				<Field label="Clave del proyecto">
					<input
						name="key"
						defaultValue={project.key}
						required
						minLength={2}
						maxLength={10}
						pattern="[A-Za-z][A-Za-z0-9]+"
					/>
				</Field>
				<Field label="Descripción">
					<textarea
						name="description"
						defaultValue={project.description}
						rows={3}
					/>
				</Field>
				<Field label="Estado">
					<select name="status" defaultValue={project.status}>
						{Object.entries(statusLabel)
							.filter(([key]) =>
								["ACTIVE", "ON_HOLD", "COMPLETED", "ARCHIVED"].includes(key),
							)
							.map(([key, label]) => (
								<option value={key} key={key}>
									{label}
								</option>
							))}
					</select>
				</Field>
			</Form>
		</Modal>
	);
}
function IssueForm({
	onClose,
	onDone,
}: {
	onClose: () => void;
	onDone: () => void;
}) {
	const [projects, setProjects] = useState<Project[]>([]);
	const [projectId, setProjectId] = useState("");
	const [members, setMembers] = useState<DirectoryUser[]>([]);
	useEffect(() => {
		api<ApiPage<Project>>("/projects?pageSize=100")
			.then((r) => setProjects(r.items))
			.catch(() => {});
	}, []);
	useEffect(() => {
		if (!projectId) {
			setMembers([]);
			return;
		}
		api<{ items: DirectoryUser[] }>(
			`/users/directory?projectId=${encodeURIComponent(projectId)}`,
		)
			.then((result) => setMembers(result.items))
			.catch(() => setMembers([]));
	}, [projectId]);
	return (
		<Modal
			title="Nueva incidencia"
			subtitle="Registra un defecto para que el equipo pueda resolverlo."
			onClose={onClose}
		>
			<Form
				onSubmit={async (v) => {
					await api("/issues", {
						method: "POST",
						body: JSON.stringify({
							...v,
							assigneeId: v.assigneeId || null,
							priority: v.priority || "MEDIUM",
							severity: v.severity || "MEDIUM",
						}),
					});
					onDone();
				}}
				submitLabel="Registrar incidencia"
			>
				<Field label="Título">
					<input
						name="title"
						placeholder="Describe el problema en una frase"
						minLength={3}
						required
					/>
				</Field>
				<Field label="Proyecto">
					<select
						name="projectId"
						required
						value={projectId}
						onChange={(event) => setProjectId(event.target.value)}
					>
						<option value="" disabled>
							Selecciona proyecto
						</option>
						{projects.map((p) => (
							<option value={p.id} key={p.id}>
								{p.key} · {p.name}
							</option>
						))}
					</select>
				</Field>
				<Field label="Responsable">
					<select name="assigneeId" defaultValue="">
						<option value="">Sin asignar</option>
						{members.map((person) => (
							<option key={person.id} value={person.id}>
								{person.name}
							</option>
						))}
					</select>
				</Field>
				<div className="form-row">
					<Field label="Prioridad">
						<select name="priority">
							<option value="LOW">Baja</option>
							<option value="MEDIUM" selected>
								Media
							</option>
							<option value="HIGH">Alta</option>
							<option value="CRITICAL">Crítica</option>
						</select>
					</Field>
					<Field label="Severidad">
						<select name="severity">
							<option value="LOW">Baja</option>
							<option value="MEDIUM" selected>
								Media
							</option>
							<option value="HIGH">Alta</option>
							<option value="CRITICAL">Crítica</option>
						</select>
					</Field>
				</div>
				<Field label="Descripción">
					<textarea
						name="description"
						rows={4}
						placeholder="Pasos para reproducir, resultado actual y esperado…"
					/>
				</Field>
			</Form>
		</Modal>
	);
}

function IssueDetailsModal({
	issueId,
	onClose,
	onUpdated,
	onNotice,
}: {
	issueId: string;
	onClose: () => void;
	onUpdated: () => void;
	onNotice: (message: string) => void;
}) {
	const [issue, setIssue] = useState<IssueDetails | null>(null);
	const [members, setMembers] = useState<DirectoryUser[]>([]);
	const [comment, setComment] = useState("");
	const [error, setError] = useState("");
	const [saving, setSaving] = useState(false);
	const load = useCallback(
		() =>
			api<{ issue: IssueDetails }>(`/issues/${issueId}`)
				.then((result) => setIssue(result.issue))
				.catch((e) => setError(e.message)),
		[issueId],
	);
	useEffect(() => {
		load();
	}, [load]);
	useEffect(() => {
		if (issue)
			api<{ items: DirectoryUser[] }>(
				`/users/directory?projectId=${encodeURIComponent(issue.project.id)}`,
			)
				.then((result) => setMembers(result.items))
				.catch(() => setMembers([]));
	}, [issue]);
	async function addComment(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setSaving(true);
		try {
			await api(`/issues/${issueId}/comments`, {
				method: "POST",
				body: JSON.stringify({ body: comment }),
			});
			setComment("");
			await load();
			onUpdated();
		} catch (e) {
			onNotice(
				e instanceof Error ? e.message : "No se pudo añadir el comentario.",
			);
		} finally {
			setSaving(false);
		}
	}
	return (
		<Modal
			title={issue?.code ?? "Detalle de incidencia"}
			subtitle={issue?.title ?? "Cargando incidencia…"}
			onClose={onClose}
		>
			{error && <ErrorBanner message={error} />}
			{!issue ? (
				<Loading />
			) : (
				<div className="detail-stack">
					<div className="detail-summary">
						<span className={`status-pill ${issue.status.toLowerCase()}`}>
							{statusLabel[issue.status]}
						</span>
						<span className={`priority-pill ${issue.severity.toLowerCase()}`}>
							<i />
							{priorityLabel[issue.severity]} severidad
						</span>
						<span className="project-pill">{issue.project.key}</span>
					</div>
					<p className="detail-description">
						{issue.description || "No se agregó una descripción."}
					</p>
					<section className="detail-section">
						<h3>Detalles</h3>
						<details className="edit-disclosure">
							<summary>Editar incidencia</summary>
							<Form
								onSubmit={async (values) => {
									await api(`/issues/${issue.id}`, {
										method: "PATCH",
										body: JSON.stringify({
											title: values.title,
											description: values.description,
											priority: values.priority,
											severity: values.severity,
											assigneeId: values.assigneeId || null,
										}),
									});
									await load();
									onUpdated();
								}}
								submitLabel="Guardar cambios"
							>
								<Field label="Título">
									<input
										name="title"
										defaultValue={issue.title}
										required
										minLength={3}
									/>
								</Field>
								<Field label="Descripción">
									<textarea
										name="description"
										defaultValue={issue.description}
										rows={3}
									/>
								</Field>
								<Field label="Responsable">
									<select
										name="assigneeId"
										defaultValue={issue.assignee?.id ?? ""}
									>
										<option value="">Sin asignar</option>
										{members.map((member) => (
											<option value={member.id} key={member.id}>
												{member.name}
											</option>
										))}
									</select>
								</Field>
								<div className="form-row">
									<Field label="Prioridad">
										<select name="priority" defaultValue={issue.priority}>
											{Object.entries(priorityLabel).map(([key, label]) => (
												<option key={key} value={key}>
													{label}
												</option>
											))}
										</select>
									</Field>
									<Field label="Severidad">
										<select name="severity" defaultValue={issue.severity}>
											{Object.entries(priorityLabel).map(([key, label]) => (
												<option key={key} value={key}>
													{label}
												</option>
											))}
										</select>
									</Field>
								</div>
							</Form>
						</details>
					</section>
					<section className="detail-section">
						<h3>Historial de cambios</h3>
						{issue.history.length ? (
							issue.history.map((entry) => (
								<div className="detail-event" key={entry.id}>
									<span className="activity-icon">
										<Activity size={13} />
									</span>
									<p>
										<b>{entry.actor.name}</b> cambió{" "}
										{entry.field === "status" ? "el estado" : "la asignación"}{" "}
										de <strong>{entry.fromValue ?? "sin asignar"}</strong> a{" "}
										<strong>{entry.toValue}</strong>
										<small>
											{new Date(entry.createdAt).toLocaleString("es")}
										</small>
									</p>
								</div>
							))
						) : (
							<p className="detail-empty">
								Todavía no hay cambios registrados.
							</p>
						)}
					</section>
					<section className="detail-section">
						<h3>
							Comentarios <span>{issue.comments.length}</span>
						</h3>
						{issue.comments.map((item) => (
							<div className="comment-item" key={item.id}>
								<span className="mini-avatar">
									{initials(item.author.name)}
								</span>
								<p>
									<b>{item.author.name}</b>
									<time>{timeAgo(item.createdAt)}</time>
									<span>{item.body}</span>
								</p>
							</div>
						))}
						<form className="comment-form" onSubmit={addComment}>
							<textarea
								aria-label="Nuevo comentario"
								value={comment}
								onChange={(event) => setComment(event.target.value)}
								placeholder="Escribe un comentario…"
								maxLength={4000}
								required
							/>
							<button
								className="primary-button"
								disabled={saving || !comment.trim()}
							>
								{saving ? (
									<LoaderCircle className="spin" size={15} />
								) : (
									"Comentar"
								)}
							</button>
						</form>
					</section>
				</div>
			)}
		</Modal>
	);
}
function TestForm({
	onClose,
	onDone,
}: {
	onClose: () => void;
	onDone: () => void;
}) {
	const [projects, setProjects] = useState<Project[]>([]);
	useEffect(() => {
		api<ApiPage<Project>>("/projects?pageSize=100")
			.then((r) => setProjects(r.items))
			.catch(() => {});
	}, []);
	return (
		<Modal
			title="Nuevo caso de prueba"
			subtitle="Especifica qué debe validar este escenario."
			onClose={onClose}
		>
			<Form
				onSubmit={async (v) => {
					const steps = String(v.steps ?? "")
						.split("\n")
						.map((s) => s.trim())
						.filter(Boolean)
						.map((instruction) => ({ instruction }));
					await api("/test-cases", {
						method: "POST",
						body: JSON.stringify({
							...v,
							steps,
							priority: v.priority || "MEDIUM",
						}),
					});
					onDone();
				}}
				submitLabel="Guardar caso"
			>
				<Field label="Título del caso">
					<input
						name="title"
						placeholder="Ej. El usuario puede restablecer su contraseña"
						required
						minLength={3}
					/>
				</Field>
				<Field label="Proyecto">
					<select name="projectId" required defaultValue="">
						<option value="" disabled>
							Selecciona proyecto
						</option>
						{projects.map((p) => (
							<option value={p.id} key={p.id}>
								{p.key} · {p.name}
							</option>
						))}
					</select>
				</Field>
				<Field label="Precondiciones">
					<textarea
						name="preconditions"
						rows={2}
						placeholder="Configuración necesaria antes de ejecutar"
					/>
				</Field>
				<Field label="Pasos de prueba">
					<textarea
						name="steps"
						rows={4}
						placeholder={"Un paso por línea\nEj. Abrir la pantalla de acceso"}
					/>
				</Field>
				<Field label="Resultado esperado">
					<textarea
						name="expectedResult"
						rows={2}
						placeholder="¿Qué debe ocurrir?"
						required
					/>
				</Field>
				<Field label="Prioridad">
					<select name="priority">
						<option value="LOW">Baja</option>
						<option value="MEDIUM" selected>
							Media
						</option>
						<option value="HIGH">Alta</option>
						<option value="CRITICAL">Crítica</option>
					</select>
				</Field>
			</Form>
		</Modal>
	);
}

function TestDetailsModal({
	testCaseId,
	onClose,
}: {
	testCaseId: string;
	onClose: () => void;
}) {
	const [testCase, setTestCase] = useState<TestCaseDetails | null>(null);
	const [error, setError] = useState("");
	const load = useCallback(
		() =>
			api<{ testCase: TestCaseDetails }>(`/test-cases/${testCaseId}`)
				.then((result) => setTestCase(result.testCase))
				.catch((e) => setError(e.message)),
		[testCaseId],
	);
	useEffect(() => {
		load();
	}, [load]);
	return (
		<Modal
			title={testCase?.code ?? "Caso de prueba"}
			subtitle={testCase?.title ?? "Cargando caso…"}
			onClose={onClose}
		>
			{error && <ErrorBanner message={error} />}
			{!testCase ? (
				<Loading />
			) : (
				<div className="detail-stack">
					<p className="detail-description">
						{testCase.preconditions
							? `Precondiciones: ${testCase.preconditions}`
							: "Sin precondiciones especificadas."}
					</p>
					<section className="detail-section">
						<h3>Pasos de prueba</h3>
						{testCase.steps.length ? (
							testCase.steps.map((step) => (
								<div className="step-item" key={step.id}>
									<span>{step.position}</span>
									<p>
										{step.instruction}
										{step.expected && <small>Esperado: {step.expected}</small>}
									</p>
								</div>
							))
						) : (
							<p className="detail-empty">No se agregaron pasos.</p>
						)}
						<p className="expected-result">
							<b>Resultado esperado</b>
							{testCase.expectedResult}
						</p>
					</section>
					<section className="detail-section">
						<h3>
							Historial de ejecuciones <span>{testCase.executions.length}</span>
						</h3>
						{testCase.executions.length ? (
							testCase.executions.map((execution) => (
								<div className="execution-history" key={execution.id}>
									<span
										className={`result-dot ${execution.result.toLowerCase()}`}
									/>
									<div>
										<b>
											{execution.result === "PASSED"
												? "Aprobado"
												: execution.result === "FAILED"
													? "Fallido"
													: "Bloqueado"}
											{execution.issue && ` · ${execution.issue.code}`}
										</b>
										<p>{execution.notes || "Sin notas"}</p>
										<small>
											{execution.executor.name} ·{" "}
											{new Date(execution.executedAt).toLocaleString("es")}
										</small>
									</div>
								</div>
							))
						) : (
							<p className="detail-empty">Todavía no hay ejecuciones.</p>
						)}
					</section>
					<details className="edit-disclosure">
						<summary>Editar caso</summary>
						<Form
							onSubmit={async (values) => {
								const steps = (values.steps ?? "")
									.split("\n")
									.map((instruction) => instruction.trim())
									.filter(Boolean)
									.map((instruction) => ({ instruction }));
								await api(`/test-cases/${testCase.id}`, {
									method: "PATCH",
									body: JSON.stringify({
										title: values.title,
										preconditions: values.preconditions,
										expectedResult: values.expectedResult,
										description: values.description,
										priority: values.priority,
										steps,
									}),
								});
								await load();
							}}
							submitLabel="Guardar cambios"
						>
							<Field label="Título">
								<input
									name="title"
									defaultValue={testCase.title}
									required
									minLength={3}
								/>
							</Field>
							<Field label="Precondiciones">
								<textarea
									name="preconditions"
									defaultValue={testCase.preconditions}
									rows={2}
								/>
							</Field>
							<Field label="Pasos (uno por línea)">
								<textarea
									name="steps"
									defaultValue={testCase.steps
										.map((step) => step.instruction)
										.join("\n")}
									rows={3}
								/>
							</Field>
							<Field label="Resultado esperado">
								<textarea
									name="expectedResult"
									defaultValue={testCase.expectedResult}
									rows={2}
									required
								/>
							</Field>
							<Field label="Prioridad">
								<select name="priority" defaultValue={testCase.priority}>
									{Object.entries(priorityLabel).map(([key, label]) => (
										<option key={key} value={key}>
											{label}
										</option>
									))}
								</select>
							</Field>
						</Form>
					</details>
				</div>
			)}
		</Modal>
	);
}

function Field({ label, children }: { label: string; children: ReactNode }) {
	return (
		<label className="field">
			<span>{label}</span>
			{children}
		</label>
	);
}
function Form({
	onSubmit,
	submitLabel,
	children,
}: {
	onSubmit: (values: Record<string, string>) => Promise<void>;
	submitLabel: string;
	children: ReactNode;
}) {
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	return (
		<form
			className="form-stack modal-form"
			onSubmit={async (e) => {
				e.preventDefault();
				setBusy(true);
				setError("");
				try {
					await onSubmit(
						Object.fromEntries(
							new FormData(e.currentTarget).entries(),
						) as Record<string, string>,
					);
				} catch (err) {
					setError(err instanceof Error ? err.message : "No se pudo guardar.");
				} finally {
					setBusy(false);
				}
			}}
		>
			{children}
			{error && <p className="form-error">{error}</p>}
			<div className="modal-actions">
				<button
					type="button"
					className="outline-button"
					onClick={() =>
						document.querySelector<HTMLButtonElement>(".modal-x")?.click()
					}
				>
					Cancelar
				</button>
				<button className="primary-button" disabled={busy}>
					{busy && <LoaderCircle className="spin" size={15} />} {submitLabel}
				</button>
			</div>
		</form>
	);
}
function Modal({
	title,
	subtitle,
	onClose,
	children,
}: {
	title: string;
	subtitle: string;
	onClose: () => void;
	children: ReactNode;
}) {
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") onClose();
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [onClose]);
	return (
		<div
			className="modal-overlay"
			onMouseDown={(e) => {
				if (e.target === e.currentTarget) onClose();
			}}
		>
			<section
				className="modal"
				role="dialog"
				aria-modal="true"
				aria-labelledby="modal-title"
			>
				<div className="modal-head">
					<div>
						<h2 id="modal-title">{title}</h2>
						<p>{subtitle}</p>
					</div>
					<button
						type="button"
						className="modal-x"
						onClick={onClose}
						aria-label="Cerrar"
					>
						<X size={18} />
					</button>
				</div>
				{children}
			</section>
		</div>
	);
}
function PageHeading({
	eyebrow,
	title,
	description,
	action,
}: {
	eyebrow: string;
	title: string;
	description: string;
	action?: ReactNode;
}) {
	return (
		<div className="page-heading">
			<div>
				<p className="eyebrow">{eyebrow}</p>
				<h1>{title}</h1>
				<p className="page-description">{description}</p>
			</div>
			{action}
		</div>
	);
}

function PageControls({
	page,
	pages,
	onPage,
}: {
	page: number;
	pages: number;
	onPage: (page: number) => void;
}) {
	if (pages <= 1) return null;
	return (
		<div className="page-controls">
			<span>
				Página {page} de {pages}
			</span>
			<div>
				<button
					type="button"
					disabled={page <= 1}
					onClick={() => onPage(page - 1)}
				>
					Anterior
				</button>
				<button
					type="button"
					disabled={page >= pages}
					onClick={() => onPage(page + 1)}
				>
					Siguiente
				</button>
			</div>
		</div>
	);
}
function Loading() {
	return (
		<div className="loading">
			<LoaderCircle className="spin" size={19} /> Cargando información…
		</div>
	);
}
function ErrorBanner({ message }: { message: string }) {
	return <div className="error-banner">{message}</div>;
}
function EmptyState({
	title,
	text,
	action,
}: {
	title: string;
	text: string;
	action?: ReactNode;
}) {
	return (
		<div className="empty-state">
			<div className="empty-mark">
				<FolderKanban size={22} />
			</div>
			<h3>{title}</h3>
			<p>{text}</p>
			{action}
		</div>
	);
}
function EmptyChart() {
	return (
		<div className="empty-chart">
			<div className="empty-chart-icon">
				<Activity size={22} />
			</div>
			<b>Sin ejecuciones en este periodo</b>
			<span>Registra resultados para ver la tendencia de calidad.</span>
		</div>
	);
}
function timeAgo(value: string) {
	const seconds = Math.floor((Date.now() - new Date(value).getTime()) / 1000);
	if (seconds < 60) return "ahora";
	if (seconds < 3600) return `hace ${Math.floor(seconds / 60)} min`;
	if (seconds < 86400) return `hace ${Math.floor(seconds / 3600)} h`;
	return new Date(value).toLocaleDateString("es", {
		day: "numeric",
		month: "short",
	});
}
