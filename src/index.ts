export type PrimitiveRouteValue = string | number | boolean;

export type RouteParamsInput = Readonly<Record<string, PrimitiveRouteValue>>;

export type RouteParams = Readonly<Record<string, string>>;

export type RouteQueryInputValue =
  PrimitiveRouteValue | null | undefined | readonly (PrimitiveRouteValue | null | undefined)[];

export type RouteQueryInput = Readonly<Record<string, RouteQueryInputValue>>;

export type RouteQueryValue = string | readonly string[];

export type RouteQuery = Readonly<Record<string, RouteQueryValue>>;

export type NamedRouteTarget = {
  name: string;
  params?: RouteParamsInput;
  query?: RouteQueryInput;
  hash?: string;
};

export type RouteTarget = string | NamedRouteTarget;

export type RouteRedirectTarget = RouteTarget;

export type RouteMeta = Record<string, unknown>;

export type RouteDefinition<TMeta extends RouteMeta = RouteMeta> = {
  path: string;
  title?: string;
  description?: string;
  componentTag?: string;
  name?: string;
  children?: readonly RouteDefinition<TMeta>[];
  redirectTo?: RouteRedirectTarget;
  meta?: TMeta;
};

export type RedirectedRoute<TRoute extends RouteDefinition = RouteDefinition> = Omit<
  TRoute,
  "path" | "children" | "redirectTo"
> & {
  path: string;
  pattern: string;
  fullPath: string;
  params: RouteParams;
  query: RouteQuery;
  hash: string;
  record: TRoute;
};

export type ResolvedRoute<TRoute extends RouteDefinition = RouteDefinition> = Omit<
  TRoute,
  "path" | "children" | "redirectTo"
> & {
  path: string;
  pattern: string;
  fullPath: string;
  params: RouteParams;
  query: RouteQuery;
  hash: string;
  record: TRoute;
  redirectedFrom?: RedirectedRoute<TRoute>;
};

export type ResolvePathOptions = {
  query?: RouteQueryInput;
  hash?: string;
};

export type NavigateOptions = ResolvePathOptions & {
  replace?: boolean;
  scroll?: boolean;
};

export type ResolveNamedRouteOptions = ResolvePathOptions & {
  params?: RouteParamsInput;
};

export type NavigateByNameOptions = ResolveNamedRouteOptions & {
  replace?: boolean;
  scroll?: boolean;
};

export type RouteNavigationReason = "load" | "navigate" | "popstate";

export type RouteNavigationContext<TRoute extends RouteDefinition = RouteDefinition> = Readonly<{
  from: Readonly<ResolvedRoute<TRoute>> | null;
  to: Readonly<ResolvedRoute<TRoute>>;
  reason: RouteNavigationReason;
}>;

export type RouteBeforeNavigateContext<TRoute extends RouteDefinition = RouteDefinition> = Omit<
  RouteNavigationContext<TRoute>,
  "reason"
> & { readonly reason: "navigate" };

export type RouteBeforeNavigateHook<TRoute extends RouteDefinition = RouteDefinition> = (
  context: RouteBeforeNavigateContext<TRoute>,
) => boolean | void;

export type RouteAfterNavigateHook<TRoute extends RouteDefinition = RouteDefinition> = (
  context: RouteNavigationContext<TRoute>,
) => void;

export type RouteChangeDetail<TRoute extends RouteDefinition = RouteDefinition> = {
  path: string;
  fullPath: string;
  hash: string;
  query: RouteQuery;
  route: ResolvedRoute<TRoute>;
};

export type ActiveRouteLinkOptions<TRoute extends RouteDefinition = RouteDefinition> = {
  linkSelector?: string;
  activeClassName?: string;
  activeAttributeName?: string;
  shouldSetActiveState?: (link: HTMLAnchorElement) => boolean;
  isLinkActive?: (
    link: HTMLAnchorElement,
    currentRoute: Readonly<ResolvedRoute<TRoute>>,
  ) => boolean;
};

export type RoutePresentationOptions<TRoute extends RouteDefinition = RouteDefinition> = {
  waitUntilReady: (element: HTMLElement, signal: AbortSignal) => PromiseLike<void>;
  timeoutMs?: number;
  onError?: (error: unknown, context: RouteNavigationContext<TRoute>) => void;
};

export type RouterRoot = Document | DocumentFragment | HTMLElement;

export type KoppajsRouterOptions<TRoute extends RouteDefinition = RouteDefinition> =
  ActiveRouteLinkOptions<TRoute> & {
    routes: readonly TRoute[];
    outlet: HTMLElement;
    root?: RouterRoot;
    document?: Document;
    window?: Window;
    basePath?: string;
    routeChangeEventName?: string;
    scrollBehavior?: ScrollBehavior;
    presentation?: RoutePresentationOptions<TRoute>;
  };

export type BasePathOptions = {
  basePath?: string;
};

export const DEFAULT_ROUTE_LINK_SELECTOR = "a[data-route]";
export const DEFAULT_ROUTE_CHANGE_EVENT_NAME = "koppajs-route-change";
export const KOPPAJS_ROUTE_CHANGE_EVENT = DEFAULT_ROUTE_CHANGE_EVENT_NAME;

const DEFAULT_ACTIVE_CLASS_NAME = "is-active";
const DEFAULT_ACTIVE_ATTRIBUTE_NAME = "aria-current";
const DEFAULT_SCROLL_BEHAVIOR: ScrollBehavior = "smooth";
const DEFAULT_PRESENTATION_TIMEOUT_MS = 15_000;
const MAX_TIMEOUT_MS = 2_147_483_647;
const ELEMENT_NODE = 1;
const MATCHER_ORIGIN = "https://koppajs-router.local";
const HISTORY_STATE_KEY = "__koppajsRouterKey";
const HISTORY_SCROLL_STATE_KEY = "__koppajsRouterScroll";
const HISTORY_SCROLL_RESTORE_MAX_FRAMES = 60;
const MAX_REDIRECT_DEPTH = 20;

type ParsedRouteTarget = {
  path: string;
  query: RouteQuery;
  hash: string;
  fullPath: string;
};

type RouteEntry<TRoute extends RouteDefinition = RouteDefinition> = {
  record: TRoute;
  fullPathTemplate: string;
  matcher: RegExp;
  paramNames: readonly string[];
};

type RankedRouteEntry<TRoute extends RouteDefinition = RouteDefinition> = RouteEntry<TRoute> & {
  specificity: readonly number[];
  insertionOrder: number;
};

type RouteRegistry<TRoute extends RouteDefinition = RouteDefinition> = {
  entries: readonly RouteEntry<TRoute>[];
  names: ReadonlyMap<string, RouteEntry<TRoute>>;
};

type ScrollPosition = {
  left: number;
  top: number;
};

type ScrollRestoreOptions = {
  shouldContinue?: () => boolean;
};

type RenderReason = RouteNavigationReason;

type RenderableRoute<TRoute extends RouteDefinition> = ResolvedRoute<TRoute> & {
  componentTag: string;
  title: string;
  description: string;
};

type PendingPresentation = { cancel: () => void };

const STAGED_ROUTE_STYLES = {
  position: "fixed",
  inset: "0",
  visibility: "hidden",
  opacity: "0",
  "pointer-events": "none",
  "clip-path": "inset(100%)",
  "transition-property": "none",
} as const;

const maskStagedRoute = (element: HTMLElement): (() => void) => {
  const hadStyle = element.hasAttribute("style");
  const previousStyles = Object.entries(STAGED_ROUTE_STYLES).map(([name, value]) => {
    const property = element.style.getPropertyValue(name);
    const priority = element.style.getPropertyPriority(name);
    element.style.setProperty(name, value, "important");
    return { name, property, priority, staged: element.style.getPropertyValue(name) };
  });
  element.setAttribute("data-koppajs-route-pending", "");
  element.setAttribute("inert", "");
  element.setAttribute("aria-hidden", "true");
  return () => {
    for (const { name, property, priority, staged } of previousStyles) {
      if (
        element.style.getPropertyValue(name) === staged &&
        element.style.getPropertyPriority(name) === "important"
      ) {
        element.style.setProperty(name, property, priority);
      }
    }
    if (!hadStyle && element.getAttribute("style") === "") element.removeAttribute("style");
    element.removeAttribute("data-koppajs-route-pending");
    element.removeAttribute("inert");
    element.removeAttribute("aria-hidden");
  };
};

const isNamedRouteTarget = (target: RouteTarget): target is NamedRouteTarget =>
  typeof target === "object" && target !== null && "name" in target;

const isScrollPosition = (value: unknown): value is ScrollPosition => {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const position = value as Record<string, unknown>;
  return Number.isFinite(position.left) && Number.isFinite(position.top);
};

const getHistoryStateRecord = (state: unknown): Record<string, unknown> =>
  typeof state === "object" && state !== null ? (state as Record<string, unknown>) : {};

const normalizePrimitiveRouteValue = (value: PrimitiveRouteValue): string => String(value);

export const normalizePath = (path: string): string => {
  if (!path || path === "") {
    return "/";
  }

  const [pathname] = path.split(/[?#]/, 1);
  const cleaned = pathname.replace(/\/+$/, "") || "/";
  return cleaned.startsWith("/") ? cleaned : `/${cleaned}`;
};

export const normalizeHash = (hash: string): string => {
  if (!hash || hash === "#") {
    return "";
  }

  return hash.startsWith("#") ? hash : `#${hash}`;
};

export const normalizeBasePath = (basePath = "/"): string => {
  if (!basePath || basePath === "/") {
    return "/";
  }

  const withLeadingSlash = basePath.startsWith("/") ? basePath : `/${basePath}`;
  const collapsed = withLeadingSlash.replace(/\/+/g, "/");
  return collapsed.endsWith("/") ? collapsed : `${collapsed}/`;
};

const parseQueryString = (searchParams: URLSearchParams): RouteQuery => {
  const query: Record<string, string | string[]> = {};

  searchParams.forEach((value, key) => {
    const existing = query[key];

    if (existing === undefined) {
      query[key] = value;
      return;
    }

    if (Array.isArray(existing)) {
      existing.push(value);
      return;
    }

    query[key] = [existing, value];
  });

  return query;
};

const createMatcherUrl = (target: string): URL => {
  const normalizedTarget =
    !target || target === ""
      ? "/"
      : target.startsWith("/")
        ? target
        : target.startsWith("?") || target.startsWith("#")
          ? `/${target}`
          : `/${target}`;

  return new URL(normalizedTarget, MATCHER_ORIGIN);
};

const stringifyQuery = (query: RouteQuery | RouteQueryInput | undefined): string => {
  if (!query) {
    return "";
  }

  const searchParams = new URLSearchParams();

  Object.entries(query).forEach(([key, value]) => {
    if (value === null || value === undefined) {
      return;
    }

    if (Array.isArray(value)) {
      value.forEach((item) => {
        if (item === null || item === undefined) {
          return;
        }

        searchParams.append(key, String(item));
      });
      return;
    }

    searchParams.append(key, String(value));
  });

  const serialized = searchParams.toString();
  return serialized === "" ? "" : `?${serialized}`;
};

const buildFullPath = (path: string, query: RouteQuery, hash: string): string =>
  `${normalizePath(path)}${stringifyQuery(query)}${normalizeHash(hash)}`;

const parseRouteTarget = (target: string): ParsedRouteTarget => {
  const url = createMatcherUrl(target);
  const path = normalizePath(decodeURIComponent(url.pathname));
  const query = parseQueryString(url.searchParams);
  const hash = url.hash === "" ? "" : `#${decodeURIComponent(url.hash.slice(1))}`;

  return {
    path,
    query,
    hash,
    fullPath: buildFullPath(path, query, hash),
  };
};

export const toHref = (routeTarget: string, options: BasePathOptions = {}): string => {
  const basePath = normalizeBasePath(options.basePath);
  const parsedTarget = parseRouteTarget(routeTarget);

  if (parsedTarget.path === "/") {
    return `${basePath}${stringifyQuery(parsedTarget.query)}${parsedTarget.hash}`;
  }

  return `${basePath}${parsedTarget.path.slice(1)}${stringifyQuery(parsedTarget.query)}${parsedTarget.hash}`;
};

export const fromLocationPathname = (pathname: string, options: BasePathOptions = {}): string => {
  const normalizedPathname = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const basePath = normalizeBasePath(options.basePath);

  if (basePath === "/") {
    return normalizePath(normalizedPathname);
  }

  const basePathWithoutTrailingSlash = basePath.slice(0, -1);

  if (normalizedPathname === basePathWithoutTrailingSlash) {
    return "/";
  }

  if (normalizedPathname.startsWith(basePath)) {
    const subPath = normalizedPathname.slice(basePath.length - 1);
    return normalizePath(subPath);
  }

  return normalizePath(normalizedPathname);
};

const buildRoutePath = (parentPath: string | null, routePath: string): string => {
  if (parentPath === null) {
    return normalizePath(routePath);
  }

  if (!routePath || routePath === "/") {
    return normalizePath(parentPath);
  }

  if (routePath.startsWith("/")) {
    return normalizePath(routePath);
  }

  const normalizedParentPath = normalizePath(parentPath);
  const normalizedRoutePath = routePath.replace(/^\/+/, "");
  return normalizePath(
    normalizedParentPath === "/"
      ? `/${normalizedRoutePath}`
      : `${normalizedParentPath}/${normalizedRoutePath}`,
  );
};

const getRouteSpecificity = (templatePath: string): readonly number[] => {
  const normalizedTemplatePath = normalizePath(templatePath);

  if (normalizedTemplatePath === "/") {
    return [4];
  }

  return normalizedTemplatePath
    .split("/")
    .filter(Boolean)
    .map((segment) => {
      if (segment === "*") {
        return 1;
      }

      if (segment.startsWith(":")) {
        return 2;
      }

      return 3;
    });
};

const compareRouteSpecificity = (left: readonly number[], right: readonly number[]): number => {
  const maxLength = Math.max(left.length, right.length);

  for (let index = 0; index < maxLength; index += 1) {
    const difference = (right[index] ?? 0) - (left[index] ?? 0);

    if (difference !== 0) {
      return difference;
    }
  }

  return right.length - left.length;
};

const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const compileRouteMatcher = (templatePath: string): Pick<RouteEntry, "matcher" | "paramNames"> => {
  if (templatePath === "/") {
    return {
      matcher: /^\/$/,
      paramNames: [],
    };
  }

  const paramNames: string[] = [];
  const matcherSource = normalizePath(templatePath)
    .split("/")
    .filter(Boolean)
    .map((segment) => {
      if (segment === "*") {
        return ".*";
      }

      if (!segment.startsWith(":")) {
        return escapeRegex(segment);
      }

      const paramName = segment.slice(1);
      paramNames.push(paramName);
      return "([^/]+)";
    })
    .join("/");

  return {
    matcher: new RegExp(`^/${matcherSource}$`),
    paramNames,
  };
};

const buildRouteRegistry = <TRoute extends RouteDefinition>(
  routes: readonly TRoute[],
): RouteRegistry<TRoute> => {
  const entries: RankedRouteEntry<TRoute>[] = [];
  const names = new Map<string, RouteEntry<TRoute>>();
  let insertionOrder = 0;

  const visit = (routeList: readonly TRoute[], parentPath: string | null): void => {
    routeList.forEach((route) => {
      const fullPathTemplate = buildRoutePath(parentPath, route.path);
      const compiled = compileRouteMatcher(fullPathTemplate);
      const entry = {
        record: route,
        fullPathTemplate,
        matcher: compiled.matcher,
        paramNames: compiled.paramNames,
        specificity: getRouteSpecificity(fullPathTemplate),
        insertionOrder,
      } satisfies RankedRouteEntry<TRoute>;

      entries.push(entry);
      insertionOrder += 1;

      if (route.name) {
        const existing = names.get(route.name);

        if (existing) {
          throw new Error(`KoppajsRouter received duplicate route name "${route.name}".`);
        }

        names.set(route.name, entry);
      }

      if (route.children && route.children.length > 0) {
        visit(route.children as readonly TRoute[], fullPathTemplate);
      }
    });
  };

  visit(routes, null);

  return {
    entries: entries
      .slice()
      .sort((left, right) => {
        const specificityComparison = compareRouteSpecificity(left.specificity, right.specificity);

        if (specificityComparison !== 0) {
          return specificityComparison;
        }

        return left.insertionOrder - right.insertionOrder;
      })
      .map((entry) => ({
        record: entry.record,
        fullPathTemplate: entry.fullPathTemplate,
        matcher: entry.matcher,
        paramNames: entry.paramNames,
      })),
    names,
  };
};

const normalizeRouteParams = (params: RouteParamsInput | RouteParams | undefined): RouteParams => {
  if (!params) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(params).map(([key, value]) => [key, normalizePrimitiveRouteValue(value)]),
  );
};

const applyParamsToPathTemplate = (templatePath: string, params: RouteParams): string =>
  normalizePath(
    templatePath.replace(/:([A-Za-z0-9_]+)/g, (_, paramName: string) => {
      const value = params[paramName];

      if (value === undefined) {
        throw new Error(
          `KoppajsRouter cannot resolve path "${templatePath}" because param "${paramName}" is missing.`,
        );
      }

      return encodeURIComponent(value);
    }),
  );

const matchRouteEntry = <TRoute extends RouteDefinition>(
  entry: RouteEntry<TRoute>,
  path: string,
): RouteParams | null => {
  const match = normalizePath(path).match(entry.matcher);

  if (!match) {
    return null;
  }

  return Object.fromEntries(
    entry.paramNames.map((paramName, index) => [
      paramName,
      decodeURIComponent(match[index + 1] ?? ""),
    ]),
  );
};

const omitRouteRecordFields = <TRoute extends RouteDefinition>(record: TRoute) => {
  const routeData = { ...record } as Partial<TRoute>;
  delete routeData.children;
  delete routeData.redirectTo;
  delete routeData.path;
  return routeData as Omit<TRoute, "path" | "children" | "redirectTo">;
};

const createRedirectedRoute = <TRoute extends RouteDefinition>(
  entry: RouteEntry<TRoute>,
  path: string,
  params: RouteParams,
  query: RouteQuery,
  hash: string,
): RedirectedRoute<TRoute> => ({
  ...omitRouteRecordFields(entry.record),
  path,
  pattern: entry.fullPathTemplate,
  fullPath: buildFullPath(path, query, hash),
  params,
  query,
  hash,
  record: entry.record,
});

const createResolvedRoute = <TRoute extends RouteDefinition>(
  entry: RouteEntry<TRoute>,
  path: string,
  params: RouteParams,
  query: RouteQuery,
  hash: string,
  redirectedFrom?: RedirectedRoute<TRoute>,
): ResolvedRoute<TRoute> => ({
  ...omitRouteRecordFields(entry.record),
  path,
  pattern: entry.fullPathTemplate,
  fullPath: buildFullPath(path, query, hash),
  params,
  query,
  hash,
  record: entry.record,
  ...(redirectedFrom ? { redirectedFrom } : {}),
});

const isCatchAllRouteEntry = (entry: RouteEntry): boolean =>
  normalizePath(entry.fullPathTemplate).split("/").filter(Boolean).includes("*");

const resolveMatchedPath = <TRoute extends RouteDefinition>(
  entry: RouteEntry<TRoute>,
  requestedPath: string,
  params: RouteParams,
): string => {
  if (isCatchAllRouteEntry(entry)) {
    return normalizePath(requestedPath);
  }

  return applyParamsToPathTemplate(entry.fullPathTemplate, params);
};

const findMatchingEntry = <TRoute extends RouteDefinition>(
  registry: RouteRegistry<TRoute>,
  path: string,
): { entry: RouteEntry<TRoute>; params: RouteParams } => {
  const normalizedPath = normalizePath(path);

  for (const entry of registry.entries) {
    const params = matchRouteEntry(entry, normalizedPath);

    if (params) {
      return {
        entry,
        params,
      };
    }
  }

  throw new Error(
    `KoppajsRouter could not match path "${normalizedPath}". Add a "*" route to handle unmatched paths.`,
  );
};

const resolveNamedRouteTarget = <TRoute extends RouteDefinition>(
  registry: RouteRegistry<TRoute>,
  target: NamedRouteTarget,
  fallbackQuery: RouteQuery = {},
  fallbackHash = "",
): ParsedRouteTarget => {
  const entry = registry.names.get(target.name);

  if (!entry) {
    throw new Error(`KoppajsRouter could not resolve named route "${target.name}".`);
  }

  const params = normalizeRouteParams(target.params);
  const path = applyParamsToPathTemplate(entry.fullPathTemplate, params);
  const query = target.query
    ? parseQueryString(new URLSearchParams(stringifyQuery(target.query)))
    : fallbackQuery;
  const hash = target.hash !== undefined ? normalizeHash(target.hash) : fallbackHash;

  return {
    path,
    query,
    hash,
    fullPath: buildFullPath(path, query, hash),
  };
};

const resolveRedirectTarget = <TRoute extends RouteDefinition>(
  registry: RouteRegistry<TRoute>,
  target: RouteRedirectTarget,
  matchedParams: RouteParams,
  query: RouteQuery,
  hash: string,
): ParsedRouteTarget => {
  if (isNamedRouteTarget(target)) {
    return resolveNamedRouteTarget(
      registry,
      {
        ...target,
        params: target.params ?? matchedParams,
      },
      query,
      hash,
    );
  }

  const parsedTarget = parseRouteTarget(target);
  const redirectedPath = applyParamsToPathTemplate(parsedTarget.path, matchedParams);
  const redirectedQuery = Object.keys(parsedTarget.query).length > 0 ? parsedTarget.query : query;
  const redirectedHash = parsedTarget.hash !== "" ? parsedTarget.hash : hash;

  return {
    path: redirectedPath,
    query: redirectedQuery,
    hash: redirectedHash,
    fullPath: buildFullPath(redirectedPath, redirectedQuery, redirectedHash),
  };
};

const resolveRouteFromParsedTarget = <TRoute extends RouteDefinition>(
  registry: RouteRegistry<TRoute>,
  target: ParsedRouteTarget,
  redirectedFrom?: RedirectedRoute<TRoute>,
  depth = 0,
): ResolvedRoute<TRoute> => {
  if (depth > MAX_REDIRECT_DEPTH) {
    throw new Error("KoppajsRouter detected a redirect loop while resolving the current route.");
  }

  const { entry, params } = findMatchingEntry(registry, target.path);
  const currentPath = resolveMatchedPath(entry, target.path, params);
  const currentRedirectSource =
    redirectedFrom ?? createRedirectedRoute(entry, currentPath, params, target.query, target.hash);

  if (entry.record.redirectTo) {
    const redirectedTarget = resolveRedirectTarget(
      registry,
      entry.record.redirectTo,
      params,
      target.query,
      target.hash,
    );

    return resolveRouteFromParsedTarget(
      registry,
      redirectedTarget,
      redirectedFrom ?? currentRedirectSource,
      depth + 1,
    );
  }

  return createResolvedRoute(entry, currentPath, params, target.query, target.hash, redirectedFrom);
};

const resolveRouteFromPathInternal = <TRoute extends RouteDefinition>(
  registry: RouteRegistry<TRoute>,
  path: string,
  options: ResolvePathOptions = {},
): ResolvedRoute<TRoute> => {
  const parsedTarget = parseRouteTarget(path);
  const query = options.query
    ? parseQueryString(new URLSearchParams(stringifyQuery(options.query)))
    : parsedTarget.query;
  const hash = options.hash !== undefined ? normalizeHash(options.hash) : parsedTarget.hash;

  return resolveRouteFromParsedTarget(registry, {
    path: parsedTarget.path,
    query,
    hash,
    fullPath: buildFullPath(parsedTarget.path, query, hash),
  });
};

const resolveRouteByNameInternal = <TRoute extends RouteDefinition>(
  registry: RouteRegistry<TRoute>,
  name: string,
  options: ResolveNamedRouteOptions = {},
): ResolvedRoute<TRoute> =>
  resolveRouteFromParsedTarget(
    registry,
    resolveNamedRouteTarget(registry, {
      name,
      params: options.params,
      query: options.query,
      hash: options.hash,
    }),
  );

const resolveRouteTargetInternal = <TRoute extends RouteDefinition>(
  registry: RouteRegistry<TRoute>,
  target: RouteTarget,
  options: ResolvePathOptions = {},
): ResolvedRoute<TRoute> => {
  if (isNamedRouteTarget(target)) {
    return resolveRouteByNameInternal(registry, target.name, {
      params: target.params,
      query: target.query,
      hash: target.hash,
    });
  }

  return resolveRouteFromPathInternal(registry, target, options);
};

export function resolveRoute<TRoute extends RouteDefinition>(
  routes: readonly TRoute[],
  path: string,
  options?: ResolvePathOptions,
): ResolvedRoute<TRoute>;
export function resolveRoute<TRoute extends RouteDefinition>(
  routes: readonly TRoute[],
  target: NamedRouteTarget,
): ResolvedRoute<TRoute>;
export function resolveRoute<TRoute extends RouteDefinition>(
  routes: readonly TRoute[],
  target: RouteTarget,
  options: ResolvePathOptions = {},
): ResolvedRoute<TRoute> {
  const registry = buildRouteRegistry(routes);
  return resolveRouteTargetInternal(registry, target, options);
}

export const resolveRouteByName = <TRoute extends RouteDefinition>(
  routes: readonly TRoute[],
  name: string,
  options: ResolveNamedRouteOptions = {},
): ResolvedRoute<TRoute> => {
  const registry = buildRouteRegistry(routes);
  return resolveRouteByNameInternal(registry, name, options);
};

const ensureMetaTag = (documentRef: Document, name: string): HTMLMetaElement => {
  const existing = documentRef.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);

  if (existing) {
    return existing;
  }

  const element = documentRef.createElement("meta");
  element.setAttribute("name", name);
  documentRef.head.append(element);
  return element;
};

export const setDocumentDescription = (documentRef: Document, content: string): void => {
  ensureMetaTag(documentRef, "description").setAttribute("content", content);
};

const nodeContainsRouteLinks = (node: Node, selector: string): boolean => {
  if (node.nodeType !== ELEMENT_NODE) {
    return false;
  }

  const element = node as Element;
  return element.matches(selector) || element.querySelector(selector) !== null;
};

const isElementNode = (value: EventTarget | null): value is Element => {
  return (
    typeof value === "object" &&
    value !== null &&
    "nodeType" in value &&
    value.nodeType === ELEMENT_NODE
  );
};

const isMouseClickEvent = (event: Event): event is MouseEvent => {
  return (
    "button" in event &&
    "metaKey" in event &&
    "ctrlKey" in event &&
    "shiftKey" in event &&
    "altKey" in event
  );
};

const asElementFromTarget = (target: EventTarget): Element => target as Element;

const extractLinkPath = (target: string): string => parseRouteTarget(target).path;

export function setActiveRouteLinks<TRoute extends RouteDefinition = RouteDefinition>(
  root: ParentNode,
  activePath: string,
  options?: ActiveRouteLinkOptions<TRoute>,
): void;
export function setActiveRouteLinks<TRoute extends RouteDefinition>(
  root: ParentNode,
  activeRoute: Readonly<ResolvedRoute<TRoute>>,
  options?: ActiveRouteLinkOptions<TRoute>,
): void;
export function setActiveRouteLinks<TRoute extends RouteDefinition>(
  root: ParentNode,
  activeRoute: string | Readonly<ResolvedRoute<TRoute>>,
  options: ActiveRouteLinkOptions<TRoute> = {},
): void {
  if (typeof activeRoute === "string" && options.isLinkActive) {
    throw new Error(
      "KoppajsRouter custom link matching requires a resolved route, not a path string.",
    );
  }
  const selector = options.linkSelector ?? DEFAULT_ROUTE_LINK_SELECTOR;
  const activeClassName = options.activeClassName ?? DEFAULT_ACTIVE_CLASS_NAME;
  const activeAttributeName = options.activeAttributeName ?? DEFAULT_ACTIVE_ATTRIBUTE_NAME;
  const normalizedActivePath = normalizePath(
    typeof activeRoute === "string" ? activeRoute : activeRoute.path,
  );

  root.querySelectorAll<HTMLAnchorElement>(selector).forEach((link) => {
    const shouldSetActiveState = options.shouldSetActiveState?.(link) ?? true;

    if (!shouldSetActiveState) {
      link.classList.remove(activeClassName);
      link.removeAttribute(activeAttributeName);
      return;
    }

    const routeTarget = link.dataset.route ?? link.getAttribute("href") ?? "/";
    const isActive =
      options.isLinkActive && typeof activeRoute !== "string"
        ? options.isLinkActive(link, activeRoute)
        : extractLinkPath(routeTarget) === normalizedActivePath;

    link.classList.toggle(activeClassName, isActive);

    if (isActive) {
      link.setAttribute(activeAttributeName, "page");
    } else {
      link.removeAttribute(activeAttributeName);
    }
  });
}

const waitForNextPaint = (windowRef: Window, callback: () => void): void => {
  if (typeof windowRef.requestAnimationFrame !== "function") {
    windowRef.setTimeout(callback, 0);
    return;
  }

  windowRef.requestAnimationFrame(() => {
    windowRef.requestAnimationFrame(() => {
      callback();
    });
  });
};

const getScrollPosition = (windowRef: Window): ScrollPosition => ({
  left: windowRef.scrollX,
  top: windowRef.scrollY,
});

const hasRestoredScrollPosition = (windowRef: Window, position: ScrollPosition): boolean =>
  Math.round(windowRef.scrollX) === Math.round(position.left) &&
  Math.round(windowRef.scrollY) === Math.round(position.top);

const getMaxScrollPosition = (windowRef: Window): ScrollPosition | null => {
  const scrollingElement = windowRef.document.scrollingElement;

  if (!scrollingElement) {
    return null;
  }

  return {
    left: Math.max(0, scrollingElement.scrollWidth - scrollingElement.clientWidth),
    top: Math.max(0, scrollingElement.scrollHeight - scrollingElement.clientHeight),
  };
};

const canReachScrollPosition = (maxPosition: ScrollPosition | null, position: ScrollPosition) =>
  maxPosition === null || (position.left <= maxPosition.left && position.top <= maxPosition.top);

const restoreScrollPositionOnce = (windowRef: Window, position: ScrollPosition): void => {
  // History restores must bypass document-level CSS smooth scrolling.
  windowRef.scrollTo({
    left: position.left,
    top: position.top,
    behavior: "instant",
  });
};

const restoreScrollPosition = (
  windowRef: Window,
  position: ScrollPosition,
  options: ScrollRestoreOptions = {},
): void => {
  const shouldContinue = options.shouldContinue ?? (() => true);
  let frames = 0;
  let previousMaxPosition = getMaxScrollPosition(windowRef);

  const scheduleRetry = (): void => {
    if (
      !shouldContinue() ||
      hasRestoredScrollPosition(windowRef, position) ||
      frames >= HISTORY_SCROLL_RESTORE_MAX_FRAMES
    ) {
      return;
    }

    frames += 1;

    const retry = (): void => {
      if (!shouldContinue()) {
        return;
      }

      const nextMaxPosition = getMaxScrollPosition(windowRef);
      const maxScrollChanged =
        previousMaxPosition === null ||
        nextMaxPosition === null ||
        previousMaxPosition.left !== nextMaxPosition.left ||
        previousMaxPosition.top !== nextMaxPosition.top;

      if (maxScrollChanged || canReachScrollPosition(nextMaxPosition, position)) {
        restoreScrollPositionOnce(windowRef, position);
      }

      previousMaxPosition = nextMaxPosition;
      scheduleRetry();
    };

    if (typeof windowRef.requestAnimationFrame === "function") {
      windowRef.requestAnimationFrame(retry);
      return;
    }

    windowRef.setTimeout(retry, 16);
  };

  restoreScrollPositionOnce(windowRef, position);
  scheduleRetry();
};

const getAnchorElement = (documentRef: Document, hash: string): HTMLElement | null => {
  if (hash === "") {
    return null;
  }

  const anchorId = decodeURIComponent(hash.slice(1));

  if (anchorId === "") {
    return null;
  }

  return documentRef.getElementById(anchorId) ?? documentRef.getElementsByName(anchorId)[0] ?? null;
};

const isRenderableRoute = (
  route: ResolvedRoute,
): route is ResolvedRoute & {
  componentTag: string;
  title: string;
  description: string;
} =>
  typeof route.componentTag === "string" &&
  route.componentTag.length > 0 &&
  typeof route.title === "string" &&
  typeof route.description === "string";

export class KoppajsRouter<TRoute extends RouteDefinition = RouteDefinition> {
  private currentRoute: ResolvedRoute<TRoute> | null = null;

  private navObserver: MutationObserver | null = null;

  private navSyncScheduled = false;

  private navSyncGeneration = 0;

  private readonly root: RouterRoot;

  private readonly documentRef: Document;

  private readonly windowRef: Window;

  private readonly basePath: string;

  private readonly routeChangeEventName: string;

  private readonly scrollBehavior: ScrollBehavior;

  private readonly activeRouteLinkOptions: ActiveRouteLinkOptions<TRoute>;

  private readonly routeRegistry: RouteRegistry<TRoute>;

  private readonly scrollPositions = new Map<number, ScrollPosition>();

  private currentHistoryKey = 0;

  private nextHistoryKey = 1;

  private presentedHistoryKey = 0;

  private pendingPresentation: PendingPresentation | null = null;

  private previousScrollRestoration: History["scrollRestoration"] | null = null;

  private scrollRestoreVersion = 0;

  private readonly beforeNavigateHooks = new Set<{ callback: RouteBeforeNavigateHook<TRoute> }>();

  private readonly afterNavigateHooks = new Set<{ callback: RouteAfterNavigateHook<TRoute> }>();

  private dispatchingHook = false;

  private hookGeneration = 0;

  constructor(private readonly options: KoppajsRouterOptions<TRoute>) {
    if (options.routes.length === 0) {
      throw new Error("KoppajsRouter requires at least one route.");
    }

    const timeoutMs = options.presentation?.timeoutMs;
    if (
      timeoutMs !== undefined &&
      (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > MAX_TIMEOUT_MS)
    ) {
      throw new RangeError(
        "KoppajsRouter presentation timeoutMs must be a positive, supported timer duration.",
      );
    }

    this.documentRef = options.document ?? document;
    this.windowRef = options.window ?? window;
    this.root = options.root ?? this.documentRef;
    this.basePath = normalizeBasePath(options.basePath);
    this.routeChangeEventName = options.routeChangeEventName ?? DEFAULT_ROUTE_CHANGE_EVENT_NAME;
    this.scrollBehavior = options.scrollBehavior ?? DEFAULT_SCROLL_BEHAVIOR;
    this.activeRouteLinkOptions = {
      linkSelector: options.linkSelector,
      activeClassName: options.activeClassName,
      activeAttributeName: options.activeAttributeName,
      shouldSetActiveState: options.shouldSetActiveState,
      isLinkActive: options.isLinkActive,
    };
    this.routeRegistry = buildRouteRegistry(options.routes);
  }

  init(): void {
    this.observeRouteLinks();
    this.ensureHistoryState();
    this.setManualScrollRestoration();
    this.windowRef.addEventListener("popstate", this.handlePopState);
    this.windowRef.addEventListener("pagehide", this.handlePageHide);
    this.root.addEventListener("click", this.handleRootClick);
    this.renderCurrentLocation("load", false);
  }

  destroy(): void {
    this.saveVisibleScrollPosition(true);
    this.windowRef.removeEventListener("popstate", this.handlePopState);
    this.windowRef.removeEventListener("pagehide", this.handlePageHide);
    this.root.removeEventListener("click", this.handleRootClick);

    if (this.navObserver) {
      this.navObserver.disconnect();
      this.navObserver = null;
    }

    this.navSyncGeneration += 1;
    this.navSyncScheduled = false;
    this.scrollRestoreVersion += 1;
    this.cancelPendingPresentation();
    this.hookGeneration += 1;
    this.beforeNavigateHooks.clear();
    this.afterNavigateHooks.clear();
    this.restoreScrollRestoration();
  }

  onBeforeNavigate(callback: RouteBeforeNavigateHook<TRoute>): () => void {
    const subscription = { callback };
    this.beforeNavigateHooks.add(subscription);
    return () => {
      this.beforeNavigateHooks.delete(subscription);
    };
  }

  onAfterNavigate<TResult extends void>(
    callback: (context: RouteNavigationContext<TRoute>) => TResult,
  ): () => void {
    const subscription = { callback };
    this.afterNavigateHooks.add(subscription);
    return () => {
      this.afterNavigateHooks.delete(subscription);
    };
  }

  navigate(path: string, options?: NavigateOptions): void;
  navigate(target: NamedRouteTarget, options?: Pick<NavigateOptions, "replace" | "scroll">): void;
  navigate(
    target: RouteTarget,
    options: NavigateOptions | Pick<NavigateOptions, "replace" | "scroll"> = {},
  ): void {
    this.assertNotDispatchingHook();
    const resolveOptions: ResolvePathOptions = {
      query: "query" in options ? options.query : undefined,
      hash: "hash" in options ? options.hash : undefined,
    };
    const resolvedRoute = isNamedRouteTarget(target)
      ? this.resolveTarget(target)
      : this.resolveTarget(target, resolveOptions);
    this.navigateToResolvedRoute(resolvedRoute, options);
  }

  navigateByName(name: string, options: NavigateByNameOptions = {}): void {
    this.assertNotDispatchingHook();
    const resolvedRoute = this.resolveByName(name, options);
    this.navigateToResolvedRoute(resolvedRoute, options);
  }

  resolve(path: string, options?: ResolvePathOptions): ResolvedRoute<TRoute>;
  resolve(target: NamedRouteTarget): ResolvedRoute<TRoute>;
  resolve(target: RouteTarget, options: ResolvePathOptions = {}): ResolvedRoute<TRoute> {
    return this.resolveTarget(target, options);
  }

  resolveByName(name: string, options: ResolveNamedRouteOptions = {}): ResolvedRoute<TRoute> {
    return resolveRouteByNameInternal(this.routeRegistry, name, options);
  }

  hrefFor(path: string, options?: ResolvePathOptions): string;
  hrefFor(target: NamedRouteTarget): string;
  hrefFor(target: RouteTarget, options: ResolvePathOptions = {}): string {
    const resolvedRoute = this.resolveTarget(target, options);
    return toHref(resolvedRoute.fullPath, { basePath: this.basePath });
  }

  getCurrentPath(): string {
    return this.currentRoute?.path ?? this.getLocationTarget().path;
  }

  getCurrentRoute(): ResolvedRoute<TRoute> {
    return this.currentRoute ?? this.resolve(this.getLocationTarget().fullPath);
  }

  private resolveTarget(
    target: RouteTarget,
    options: ResolvePathOptions = {},
  ): ResolvedRoute<TRoute> {
    return resolveRouteTargetInternal(this.routeRegistry, target, options);
  }

  private readonly handlePopState = (event: PopStateEvent): void => {
    this.saveVisibleScrollPosition();

    const nextKey = this.getHistoryStateKey(event.state);
    if (nextKey !== null) {
      this.registerHistoryKey(nextKey);
    } else {
      this.ensureHistoryState();
    }

    this.renderCurrentLocation("popstate", true, event.state);
  };

  private readonly handlePageHide = (): void => {
    this.saveVisibleScrollPosition(true);
  };

  private readonly handleRootClick = (event: Event): void => {
    if (!isElementNode(event.target)) {
      return;
    }

    const selector = this.activeRouteLinkOptions.linkSelector ?? DEFAULT_ROUTE_LINK_SELECTOR;
    const anchor = asElementFromTarget(event.target).closest<HTMLAnchorElement>(selector);

    if (!anchor) {
      return;
    }

    if (!isMouseClickEvent(event)) {
      return;
    }

    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    if (anchor.hasAttribute("download")) {
      return;
    }

    const target = anchor.getAttribute("target");

    if (target && target !== "_self") {
      return;
    }

    const routeTarget = anchor.dataset.route ?? anchor.getAttribute("href");

    if (!routeTarget) {
      return;
    }

    event.preventDefault();
    this.navigate(routeTarget);
  };

  private getLocationTarget(): ParsedRouteTarget {
    const path = fromLocationPathname(this.windowRef.location.pathname, {
      basePath: this.basePath,
    });
    const query = parseQueryString(new URLSearchParams(this.windowRef.location.search));
    const hash = normalizeHash(decodeURIComponent(this.windowRef.location.hash));

    return {
      path,
      query,
      hash,
      fullPath: buildFullPath(path, query, hash),
    };
  }

  private renderCurrentLocation(
    reason: RenderReason,
    scroll: boolean,
    historyState?: unknown,
  ): void {
    const locationTarget = this.getLocationTarget();
    const resolvedRoute = resolveRouteFromParsedTarget(this.routeRegistry, locationTarget);
    this.renderResolvedRoute(resolvedRoute, reason, scroll, historyState);
  }

  private assertNotDispatchingHook(): void {
    if (this.dispatchingHook) {
      throw new Error("KoppajsRouter cannot navigate inside a navigation hook.");
    }
  }

  private callHook<TContext, TResult>(
    callback: (context: TContext) => TResult,
    context: TContext,
    phase: "before" | "after",
  ): TResult {
    this.dispatchingHook = true;
    try {
      const result = callback(context);
      if ((typeof result === "object" && result !== null) || typeof result === "function") {
        const thenable = result as { then?: unknown };
        if (typeof thenable.then === "function") {
          throw new TypeError(`KoppajsRouter ${phase} navigation hooks must be synchronous.`);
        }
      }
      return result;
    } finally {
      this.dispatchingHook = false;
    }
  }

  private runBeforeNavigateHooks(route: ResolvedRoute<TRoute>): boolean {
    const generation = this.hookGeneration;
    const context: RouteBeforeNavigateContext<TRoute> = {
      from: this.currentRoute,
      to: route,
      reason: "navigate",
    };
    for (const subscription of [...this.beforeNavigateHooks]) {
      if (!this.beforeNavigateHooks.has(subscription)) {
        continue;
      }
      const result = this.callHook(subscription.callback, context, "before");
      if (result === false || generation !== this.hookGeneration) {
        return false;
      }
    }
    return true;
  }

  private runAfterNavigateHooks(
    from: ResolvedRoute<TRoute> | null,
    to: ResolvedRoute<TRoute>,
    reason: RenderReason,
    version: number,
    generation: number,
  ): void {
    const context: RouteNavigationContext<TRoute> = { from, to, reason };
    for (const subscription of [...this.afterNavigateHooks]) {
      if (
        version !== this.scrollRestoreVersion ||
        generation !== this.hookGeneration ||
        this.currentRoute !== to
      ) {
        return;
      }
      if (this.afterNavigateHooks.has(subscription)) {
        this.callHook(subscription.callback, context, "after");
      }
    }
  }

  private navigateToResolvedRoute(
    resolvedRoute: ResolvedRoute<TRoute>,
    options: Pick<NavigateOptions, "replace" | "scroll">,
  ): void {
    if (!isRenderableRoute(resolvedRoute)) {
      throw new Error(
        `KoppajsRouter cannot render route "${resolvedRoute.pattern}" because title, description, and componentTag are required on the final resolved route.`,
      );
    }
    if (!this.runBeforeNavigateHooks(resolvedRoute)) {
      return;
    }
    this.saveVisibleScrollPosition(true);

    const currentFullPath = this.getLocationTarget().fullPath;
    const targetHref = toHref(resolvedRoute.fullPath, { basePath: this.basePath });
    const currentHref = toHref(currentFullPath, { basePath: this.basePath });
    const shouldReplace = (options.replace ?? false) || currentHref === targetHref;
    const nextKey = this.createHistoryKey();
    const historyState = getHistoryStateRecord(this.windowRef.history.state);
    const nextState: Record<string, unknown> = {
      ...historyState,
      [HISTORY_STATE_KEY]: nextKey,
    };
    delete nextState[HISTORY_SCROLL_STATE_KEY];

    if (shouldReplace) {
      this.windowRef.history.replaceState(nextState, "", targetHref);
    } else {
      this.windowRef.history.pushState(nextState, "", targetHref);
    }

    this.currentHistoryKey = nextKey;
    this.renderResolvedRoute(resolvedRoute, "navigate", options.scroll ?? true);
  }

  private ensureHistoryState(): void {
    const stateKey = this.getHistoryStateKey(this.windowRef.history.state);

    if (stateKey !== null) {
      this.registerHistoryKey(stateKey);
      return;
    }

    const nextKey = this.createHistoryKey();
    this.windowRef.history.replaceState(
      {
        ...getHistoryStateRecord(this.windowRef.history.state),
        [HISTORY_STATE_KEY]: nextKey,
      },
      "",
      this.windowRef.location.href,
    );
    this.currentHistoryKey = nextKey;
  }

  private createHistoryKey(): number {
    const nextKey = this.nextHistoryKey;
    this.nextHistoryKey += 1;
    return nextKey;
  }

  private registerHistoryKey(historyKey: number): void {
    this.currentHistoryKey = historyKey;
    this.nextHistoryKey = Math.max(this.nextHistoryKey, historyKey + 1);
  }

  private getHistoryStateKey(state: unknown): number | null {
    if (
      typeof state === "object" &&
      state !== null &&
      HISTORY_STATE_KEY in state &&
      typeof (state as Record<string, unknown>)[HISTORY_STATE_KEY] === "number"
    ) {
      return (state as Record<string, number>)[HISTORY_STATE_KEY];
    }

    return null;
  }

  private saveVisibleScrollPosition(persist = false): void {
    const key = this.options.presentation ? this.presentedHistoryKey : this.currentHistoryKey;
    this.saveScrollPosition(key, persist);
  }

  private saveScrollPosition(historyKey: number, persist = false): void {
    if (!historyKey) {
      return;
    }

    const position = getScrollPosition(this.windowRef);
    this.scrollPositions.set(historyKey, position);

    if (persist) {
      this.persistScrollPosition(historyKey, position);
    }
  }

  private persistScrollPosition(historyKey: number, position: ScrollPosition): void {
    const historyState = getHistoryStateRecord(this.windowRef.history.state);

    if (this.getHistoryStateKey(historyState) !== historyKey) {
      return;
    }

    this.windowRef.history.replaceState(
      {
        ...historyState,
        [HISTORY_STATE_KEY]: historyKey,
        [HISTORY_SCROLL_STATE_KEY]: position,
      },
      "",
      this.windowRef.location.href,
    );
  }

  private getSavedScrollPosition(state: unknown): ScrollPosition | null {
    const mapPosition = this.scrollPositions.get(this.currentHistoryKey);

    if (mapPosition) {
      return mapPosition;
    }

    const historyState = getHistoryStateRecord(state);
    const persistedPosition =
      historyState[HISTORY_SCROLL_STATE_KEY] ??
      getHistoryStateRecord(this.windowRef.history.state)[HISTORY_SCROLL_STATE_KEY];

    return isScrollPosition(persistedPosition) ? persistedPosition : null;
  }

  private setManualScrollRestoration(): void {
    if (!("scrollRestoration" in this.windowRef.history)) {
      return;
    }

    this.previousScrollRestoration = this.windowRef.history.scrollRestoration;
    this.windowRef.history.scrollRestoration = "manual";
  }

  private restoreScrollRestoration(): void {
    if (this.previousScrollRestoration === null) {
      return;
    }

    this.windowRef.history.scrollRestoration = this.previousScrollRestoration;
    this.previousScrollRestoration = null;
  }

  private observeRouteLinks(): void {
    if (this.navObserver) {
      return;
    }

    this.navObserver = new MutationObserver((mutations: MutationRecord[]) => {
      const hasRouteLinkMutation = mutations.some((mutation) => {
        const changedNodes = [
          ...Array.from(mutation.addedNodes),
          ...Array.from(mutation.removedNodes),
        ];
        return changedNodes.some((node) =>
          nodeContainsRouteLinks(
            node,
            this.activeRouteLinkOptions.linkSelector ?? DEFAULT_ROUTE_LINK_SELECTOR,
          ),
        );
      });

      if (!hasRouteLinkMutation) {
        return;
      }

      this.scheduleActiveRouteLinkSync();
    });

    this.navObserver.observe(this.root, { childList: true, subtree: true });
  }

  private scheduleActiveRouteLinkSync(): void {
    if (this.navSyncScheduled) {
      return;
    }

    this.navSyncScheduled = true;
    const generation = this.navSyncGeneration;
    queueMicrotask(() => {
      if (generation !== this.navSyncGeneration) {
        return;
      }
      this.navSyncScheduled = false;
      if (this.currentRoute) {
        setActiveRouteLinks(this.root, this.currentRoute, this.activeRouteLinkOptions);
      }
    });
  }

  private renderResolvedRoute(
    route: ResolvedRoute<TRoute>,
    reason: RenderReason,
    shouldScroll: boolean,
    historyState?: unknown,
  ): void {
    if (!isRenderableRoute(route)) {
      throw new Error(
        `KoppajsRouter cannot render route "${route.pattern}" because title, description, and componentTag are required on the final resolved route.`,
      );
    }

    const version = ++this.scrollRestoreVersion;
    const hookGeneration = this.hookGeneration;
    const commit = (focusTarget?: HTMLElement) => {
      if (version === this.scrollRestoreVersion) {
        this.commitResolvedRoute(
          route,
          reason,
          shouldScroll,
          version,
          hookGeneration,
          historyState,
          focusTarget,
        );
      }
    };
    if (this.options.presentation) {
      this.cancelPendingPresentation();
      if (version === this.scrollRestoreVersion)
        this.prepareRoute(route, reason, this.options.presentation, commit);
      return;
    }

    this.options.outlet.innerHTML = `<${route.componentTag}></${route.componentTag}>`;
    commit();
  }

  private cancelPendingPresentation(): void {
    this.pendingPresentation?.cancel();
  }

  private prepareRoute(
    route: RenderableRoute<TRoute>,
    reason: RenderReason,
    presentation: RoutePresentationOptions<TRoute>,
    commit: (focusTarget?: HTMLElement) => void,
  ): void {
    const outlet = this.options.outlet;
    const element = this.documentRef.createElement(route.componentTag);
    const reveal = maskStagedRoute(element);
    const previousBusy = outlet.getAttribute("aria-busy");
    const controller = new AbortController();
    const context: RouteNavigationContext<TRoute> = { from: this.currentRoute, to: route, reason };
    // A non-cooperative adapter promise must not keep the router or the discarded DOM alive.
    const callbacks: { success?: () => void; failure?: (error: unknown) => void } = {};
    const release = () => {
      this.pendingPresentation = null;
      callbacks.success = undefined;
      callbacks.failure = undefined;
      this.windowRef.clearTimeout(timeout);
      if (previousBusy === null) outlet.removeAttribute("aria-busy");
      else outlet.setAttribute("aria-busy", previousBusy);
    };
    const pending: PendingPresentation = {
      cancel: () => {
        release();
        element.remove();
        controller.abort();
      },
    };
    const fail = (error: unknown) => {
      if (this.pendingPresentation !== pending) return;
      pending.cancel();
      if (presentation.onError) presentation.onError(error, context);
      else console.error(`KoppajsRouter could not present route "${route.fullPath}".`, error);
    };
    const timeout = this.windowRef.setTimeout(
      () =>
        fail(
          new DOMException(`Timed out while preparing route "${route.fullPath}".`, "TimeoutError"),
        ),
      presentation.timeoutMs ?? DEFAULT_PRESENTATION_TIMEOUT_MS,
    );
    callbacks.success = () => {
      if (element.parentNode !== outlet || !element.isConnected) {
        fail(
          new DOMException("The pending route is no longer connected to its outlet.", "AbortError"),
        );
        return;
      }
      const previousNodes = Array.from(outlet.childNodes).filter((node) => node !== element);
      const activeElement = this.documentRef.activeElement;
      const moveFocus =
        activeElement !== null && previousNodes.some((node) => node.contains(activeElement));
      this.saveVisibleScrollPosition();
      release();
      reveal();
      for (const node of previousNodes) {
        if (node.parentNode === outlet) outlet.removeChild(node);
      }
      commit(moveFocus ? element : undefined);
    };
    callbacks.failure = fail;
    this.pendingPresentation = pending;
    outlet.setAttribute("aria-busy", "true");
    if (this.pendingPresentation !== pending) return;
    outlet.append(element);
    if (this.pendingPresentation !== pending) return;
    try {
      void Promise.resolve(presentation.waitUntilReady(element, controller.signal))
        .then(
          () => callbacks.success?.(),
          (error: unknown) => callbacks.failure?.(error),
        )
        .catch((error: unknown) =>
          queueMicrotask(() => {
            throw error;
          }),
        );
    } catch (error) {
      fail(error);
    }
  }

  private commitResolvedRoute(
    route: RenderableRoute<TRoute>,
    reason: RenderReason,
    shouldScroll: boolean,
    scrollRestoreVersion: number,
    hookGeneration: number,
    historyState: unknown,
    focusTarget?: HTMLElement,
  ): void {
    const previousRoute = this.currentRoute;
    this.presentedHistoryKey = this.currentHistoryKey;
    this.documentRef.title = route.title;
    setDocumentDescription(this.documentRef, route.description);
    this.currentRoute = route;
    setActiveRouteLinks(this.root, route, this.activeRouteLinkOptions);
    if (focusTarget) {
      if (!focusTarget.hasAttribute("tabindex")) focusTarget.tabIndex = -1;
      focusTarget.focus({ preventScroll: true });
    }
    if (scrollRestoreVersion !== this.scrollRestoreVersion) return;
    this.windowRef.dispatchEvent(
      new CustomEvent<RouteChangeDetail<TRoute>>(this.routeChangeEventName, {
        detail: {
          path: route.path,
          fullPath: route.fullPath,
          hash: route.hash,
          query: route.query,
          route,
        },
      }),
    );

    waitForNextPaint(this.windowRef, () => {
      if (scrollRestoreVersion !== this.scrollRestoreVersion) {
        return;
      }

      this.applyScroll(route, reason, shouldScroll, scrollRestoreVersion, historyState);
    });
    this.runAfterNavigateHooks(previousRoute, route, reason, scrollRestoreVersion, hookGeneration);
  }

  private applyScroll(
    route: ResolvedRoute<TRoute>,
    reason: RenderReason,
    shouldScroll: boolean,
    scrollRestoreVersion: number,
    historyState: unknown,
  ): void {
    if (reason === "load") {
      const savedPosition = this.getSavedScrollPosition(this.windowRef.history.state);

      if (savedPosition) {
        restoreScrollPosition(this.windowRef, savedPosition, {
          shouldContinue: () => scrollRestoreVersion === this.scrollRestoreVersion,
        });
        return;
      }

      if (route.hash !== "") {
        this.scrollToAnchor(route.hash, "auto");
      }

      return;
    }

    if (reason === "popstate") {
      const savedPosition = this.getSavedScrollPosition(historyState);

      if (savedPosition) {
        restoreScrollPosition(this.windowRef, savedPosition, {
          shouldContinue: () => scrollRestoreVersion === this.scrollRestoreVersion,
        });
        return;
      }

      if (route.hash !== "") {
        this.scrollToAnchor(route.hash, "auto");
      }

      return;
    }

    if (route.hash !== "") {
      this.scrollToAnchor(route.hash, shouldScroll ? this.scrollBehavior : "auto");
      return;
    }

    if (!shouldScroll) {
      return;
    }

    this.windowRef.scrollTo({
      left: 0,
      top: 0,
      behavior: this.scrollBehavior,
    });
  }

  private scrollToAnchor(hash: string, behavior: ScrollBehavior): void {
    const anchorElement = getAnchorElement(this.documentRef, hash);

    if (anchorElement && typeof anchorElement.scrollIntoView === "function") {
      anchorElement.scrollIntoView({
        behavior,
        block: "start",
      });
      return;
    }

    this.windowRef.scrollTo({
      left: 0,
      top: 0,
      behavior: "auto",
    });
  }
}
