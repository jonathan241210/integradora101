import type {
  AdminApi,
  PageMeta,
  StaffAccountDto,
  StaffCreateInput,
  StaffListQuery,
  StaffOptionsDto,
  StaffUpdateInput,
} from "./admin-types";
import { sectionsForPermissions } from "./navigation";
import { departmentSelectionChanges, suggestRole } from "./staff-role-suggestion";

export { suggestRole };
import { describeApiError } from "./api-errors";
import { runUnprotected, type RunProtected } from "./step-up";
import {
  initialInlineListState,
  inlineListReducer,
  reportInlineLoadError,
  runInlineOperation,
  type InlineConfirmCopy,
  type InlineListAction,
  type InlineListState,
  type PendingAction,
  type PendingActionType,
} from "./inline-list";

export type StaffQuery = {
  search: string;
  role: string;
  department_id: string;
  status: "" | "active" | "inactive";
  sort: NonNullable<StaffListQuery["sort"]>;
  page: number;
};

export type StaffState = InlineListState<StaffAccountDto, StaffFormValues> & {
  query: StaffQuery;
  meta: PageMeta | null;
  options: StaffOptionsDto | null;
  optionsError: string;
  /** El administrador eligió el rol a mano: cambiar el área ya no lo pisa (dashboard-020 CA-39). */
  roleChosenManually: boolean;
};

export type StaffAction =
  | InlineListAction<StaffAccountDto, StaffFormValues>
  | { type: "page-loaded"; items: StaffAccountDto[]; meta: PageMeta }
  | { type: "query-changed"; changes: Partial<StaffQuery> }
  | { type: "options-loaded"; options: StaffOptionsDto }
  | { type: "options-failed"; message: string }
  | { type: "role-chosen"; role: string };

export type StaffDispatch = (action: StaffAction) => void;

export type StaffFormValues = {
  first_name: string;
  last_name: string;
  second_last_name: string;
  email: string;
  department_id: string;
  role: string;
  password: string;
};

export const initialStaffQuery: StaffQuery = {
  search: "",
  role: "",
  department_id: "",
  status: "",
  sort: "newest",
  page: 1,
};

export function staffAccountsReducer(
  state: StaffState,
  action: StaffAction,
): StaffState {
  switch (action.type) {
    case "page-loaded":
      return {
        ...state,
        ...inlineListReducer<StaffAccountDto, StaffFormValues>(state, { type: "loaded", items: action.items }),
        meta: action.meta,
      };
    case "query-changed": {
      const resetsPage = Object.keys(action.changes).some((key) => key !== "page");

      return {
        ...state,
        query: {
          ...state.query,
          ...action.changes,
          page: resetsPage && action.changes.page === undefined
            ? 1
            : action.changes.page ?? state.query.page,
        },
      };
    }
    case "options-loaded":
      return { ...state, options: action.options, optionsError: "" };
    case "options-failed":
      return { ...state, optionsError: action.message };
    case "role-chosen":
      return { ...state, form: { ...state.form, role: action.role }, roleChosenManually: true };
    case "edit-started":
    case "edit-cancelled":
      // Al abrir o cerrar la edición el rol queda como está; el área nunca lo cambia solo al editar (CA-38).
      return {
        ...state,
        ...inlineListReducer<StaffAccountDto, StaffFormValues>(state, action),
        roleChosenManually: false,
      };
    case "saved":
      return {
        ...state,
        ...inlineListReducer<StaffAccountDto, StaffFormValues>(state, action),
        roleChosenManually: action.resetForm ? false : state.roleChosenManually,
      };
    default:
      return { ...state, ...inlineListReducer<StaffAccountDto, StaffFormValues>(state, action) };
  }
}

/** Cuenta de solo lectura: se gestiona desde la consola del servidor (dashboard-017 CA-04). */
export function isConsoleManaged(account: StaffAccountDto): boolean {
  return account.managed_by_console === true;
}

export const CONSOLE_MANAGED_LABEL = "Gestionada desde la consola del servidor";

export const TWO_FACTOR_REQUIRED_NOTE =
  "Esta cuenta deberá configurar su segundo factor (2FA) al iniciar sesión por primera vez.";

export type RoleSummary = {
  /** Secciones que abre el rol, derivadas de los permisos que entrega la API. */
  sections: string[];
  twoFactorRequired: boolean;
};

/** Resumen de solo lectura del rol elegido (CA-02, CA-03); `null` sin rol válido. */
export function roleSummary(
  role: string,
  roles: StaffOptionsDto["roles"] | undefined,
): RoleSummary | null {
  const found = roles?.find((item) => item.name === role);

  if (!found) return null;

  return {
    sections: sectionsForPermissions(found.permissions.map((permission) => permission.name)),
    twoFactorRequired: found.two_factor_required === true,
  };
}

export function parseStatusFilter(value: string): StaffQuery["status"] {
  return value === "active" || value === "inactive" ? value : "";
}

export function emptyStaffForm(): StaffFormValues {
  return {
    first_name: "",
    last_name: "",
    second_last_name: "",
    email: "",
    department_id: "",
    role: "",
    password: "",
  };
}

export const initialStaffState: StaffState = {
  ...initialInlineListState<StaffAccountDto, StaffFormValues>(emptyStaffForm()),
  query: initialStaffQuery,
  meta: null,
  options: null,
  optionsError: "",
  roleChosenManually: false,
};

export function staffFormFromAccount(account: StaffAccountDto): StaffFormValues {
  return {
    first_name: account.first_name,
    last_name: account.last_name,
    second_last_name: account.second_last_name ?? "",
    email: account.email,
    department_id: account.department ? String(account.department.id) : "",
    role: account.role?.name ?? "",
    password: "",
  };
}

export function toStaffCreateInput(values: StaffFormValues): StaffCreateInput {
  return {
    first_name: values.first_name.trim(),
    last_name: values.last_name.trim(),
    second_last_name: values.second_last_name.trim() || null,
    email: values.email.trim(),
    department_id: Number(values.department_id),
    role: values.role,
    password: values.password,
  };
}

/** El correo no se edita: no forma parte de la actualización. */
export function toStaffUpdateInput(values: StaffFormValues): StaffUpdateInput {
  return {
    first_name: values.first_name.trim(),
    last_name: values.last_name.trim(),
    second_last_name: values.second_last_name.trim() || null,
    department_id: Number(values.department_id),
    role: values.role,
  };
}

export function toStaffListQuery(query: StaffQuery): StaffListQuery {
  return {
    search: query.search.trim(),
    role: query.role,
    department_id: query.department_id,
    status: query.status,
    sort: query.sort,
    page: query.page,
  };
}

export function getStaffConfirmation(
  type: PendingActionType,
  account: StaffAccountDto,
): InlineConfirmCopy {
  const name = account.full_name;

  switch (type) {
    case "status":
      return account.is_active
        ? {
            label: `Confirmar desactivar la cuenta de ${name}`,
            message: `¿Desactivar la cuenta de ${name}? Se cerrarán sus sesiones y no podrá iniciar sesión hasta que se active de nuevo.`,
            confirmLabel: "Confirmar",
            danger: true,
          }
        : {
            label: `Confirmar activar la cuenta de ${name}`,
            message: `¿Activar la cuenta de ${name}? Podrá iniciar sesión de nuevo.`,
            confirmLabel: "Confirmar",
            danger: false,
          };
    case "delete":
      return {
        label: `Confirmar eliminar la cuenta de ${name}`,
        message: `¿Eliminar la cuenta de ${name}? Es una baja lógica: se cerrarán sus sesiones y dejará de aparecer en la lista.`,
        confirmLabel: "Confirmar",
        danger: true,
      };
    case "reset-password":
      return {
        label: `Restablecer la contraseña de ${name}`,
        message: `Escribe la nueva contraseña de ${name}. Se cerrarán sus sesiones abiertas.`,
        confirmLabel: "Confirmar",
        danger: true,
      };
    case "reset-two-factor":
      return {
        label: `Confirmar restablecer el 2FA de ${name}`,
        message: `¿Restablecer el 2FA de ${name}? Su segundo factor se borrará y tendrá que volver a configurarlo en su próximo acceso; se cerrarán sus sesiones.`,
        confirmLabel: "Confirmar",
        danger: true,
      };
  }
}

export async function loadStaffAccounts(
  api: AdminApi,
  dispatch: StaffDispatch,
  query: StaffQuery,
  silent = false,
  isCurrent: () => boolean = () => true,
): Promise<void> {
  if (!silent) dispatch({ type: "load-started" });

  try {
    const page = await api.users.list(toStaffListQuery(query));

    if (!isCurrent()) return;

    if (page.data.length === 0 && query.page > 1) {
      // Se eliminó el último elemento de la página: retrocede (la carga la dispara el cambio de consulta).
      dispatch({
        type: "query-changed",
        changes: { page: Math.max(1, Math.min(query.page - 1, page.meta.last_page)) },
      });
      return;
    }

    dispatch({ type: "page-loaded", items: page.data, meta: page.meta });
  } catch (error) {
    if (isCurrent()) reportInlineLoadError<StaffAccountDto, StaffFormValues>(dispatch, error, silent);
  }
}

export async function loadStaffOptions(
  api: AdminApi,
  dispatch: StaffDispatch,
): Promise<void> {
  try {
    dispatch({ type: "options-loaded", options: await api.users.options() });
  } catch (error) {
    const described = describeApiError(error);

    if (!described.unauthorized) {
      dispatch({ type: "options-failed", message: described.message });
    }
  }
}

type Reload = () => Promise<void>;

/** Valores del formulario al cambiar el área: sugiere el rol salvo elección manual (CA-38, CA-39). */
export function staffDepartmentChanges(
  state: StaffState,
  departmentId: string,
): Partial<StaffFormValues> {
  return departmentSelectionChanges({
    options: state.options,
    departmentId,
    currentRole: state.form.role,
    roleChosenManually: state.roleChosenManually,
    editing: state.editing !== null,
  });
}

/** Alta o edición según `state.editing`. */
export function saveStaffAccount(
  api: AdminApi,
  dispatch: StaffDispatch,
  state: StaffState,
  reload: Reload,
  protect: RunProtected = runUnprotected,
): Promise<boolean> {
  // Doble envío: con una petición del formulario en curso no se lanza otra.
  if (state.saving) return Promise.resolve(false);

  const { editing, form } = state;

  return runInlineOperation<StaffAccountDto, StaffFormValues>(
    dispatch,
    () =>
      editing
        ? // Cambiar el rol pide contraseña en modo Siempre (api-021 CA-36).
          protect((password) =>
            api.users.update(
              editing.id,
              password === undefined
                ? toStaffUpdateInput(form)
                : { ...toStaffUpdateInput(form), password },
            ),
          )
        : protect(() => api.users.create(toStaffCreateInput(form))),
    {
      notice: editing ? "Los cambios de la cuenta se guardaron." : "La cuenta se creó correctamente.",
      scope: "form",
      resetForm: emptyStaffForm(),
      reload,
    },
  );
}

/**
 * Ejecuta la acción en línea abierta. La contraseña nueva solo viaja como
 * argumento hacia la API: no se guarda en ningún estado (RN-04).
 */
export function confirmStaffAction(
  api: AdminApi,
  dispatch: StaffDispatch,
  state: StaffState,
  password: string,
  reload: Reload,
  protect: RunProtected = runUnprotected,
): Promise<boolean> {
  const action = state.pendingAction;
  const account = state.items.find((item) => item.id === action?.id);

  if (!action || !account || state.actionBusy) return Promise.resolve(false);

  const name = account.full_name;
  const run = (operation: () => Promise<unknown>, notice: string) =>
    runInlineOperation<StaffAccountDto, StaffFormValues>(dispatch, operation, {
      notice,
      scope: "action",
      resetForm: state.editing?.id === account.id ? emptyStaffForm() : null,
      reload,
    });

  switch (action.type) {
    case "status":
      return run(
        () => protect(() => api.users.setStatus(account.id, !account.is_active)),
        account.is_active ? `La cuenta de ${name} se desactivó.` : `La cuenta de ${name} se activó.`,
      );
    case "delete":
      return run(() => protect(() => api.users.remove(account.id)), `La cuenta de ${name} se eliminó.`);
    case "reset-password":
      return run(
        // `current_password` es la contraseña de quien opera (CA-17); `password`, la nueva.
        () =>
          protect(
            (confirmation) =>
              confirmation === undefined
                ? api.users.resetPassword(account.id, password)
                : api.users.resetPassword(account.id, password, confirmation),
            { passwordField: "current_password" },
          ),
        `La contraseña de ${name} se restableció.`,
      );
    case "reset-two-factor":
      return run(
        () =>
          protect((confirmation) =>
            confirmation === undefined
              ? api.users.resetTwoFactor(account.id)
              : api.users.resetTwoFactor(account.id, confirmation),
          ),
        `La verificación en dos pasos de ${name} se restableció.`,
      );
    default:
      return Promise.resolve(false);
  }
}

export type StaffAccountsViewModel = {
  state: StaffState;
  actions: {
    changeQuery: (changes: Partial<StaffQuery>) => void;
    reload: () => void;
    /** Reintenta la carga de roles y áreas (dashboard-020 CA-25). */
    reloadOptions: () => void;
    dismissNotice: () => void;
    toggleForm: () => void;
    changeForm: (changes: Partial<StaffFormValues>) => void;
    changeDepartment: (departmentId: string) => void;
    /** Elección manual del rol: deja de sugerirse al cambiar el área. */
    changeRole: (role: string) => void;
    startEdit: (account: StaffAccountDto) => void;
    cancelEdit: () => void;
    submit: () => void;
    openAction: (action: PendingAction) => void;
    closeAction: () => void;
    confirmAction: (password: string) => void;
  };
};

/**
 * Confirmación por abrir para la cuenta elegida en el buscador (CA-38). Solo
 * las acciones de cuenta; no ejecuta nada. `null` si la cuenta no está en la
 * página cargada (CA-24) o la acción no es de Usuarios.
 */
export function pendingActionForFocus(
  items: StaffAccountDto[],
  focus: { id: number; action?: string },
): PendingAction | null {
  const type = focus.action;

  if (type !== "status" && type !== "reset-password" && type !== "reset-two-factor" && type !== "delete") {
    return null;
  }

  // Las cuentas admin son de solo lectura: el buscador no abre acciones (CA-04).
  return items.some((account) => account.id === focus.id && !isConsoleManaged(account))
    ? { type, id: focus.id }
    : null;
}
