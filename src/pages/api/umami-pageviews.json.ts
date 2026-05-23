import type { APIRoute } from "astro";

export const prerender = false;

const UMAMI_CONFIG = {
	shareUrl: "https://cloud.umami.is/analytics/us/share/pBFqYW1e5248KxEz",
};

let umamiInternal = {
	baseUrl: "",
	websiteId: "",
	shareToken: "",
	shareId: "",
	isReady: false as boolean,
	initPromise: null as Promise<void> | null,
};

async function initUmamiConfig() {
	if (umamiInternal.initPromise) {
		return umamiInternal.initPromise;
	}

	umamiInternal.initPromise = (async () => {
		try {
			const sharePath = UMAMI_CONFIG.shareUrl.split("/share/")[1];
			if (!sharePath) throw new Error("Invalid Umami Share URL");

			const region = UMAMI_CONFIG.shareUrl.includes("/analytics/eu/")
				? "eu"
				: "us";
			const apiBase = `https://cloud.umami.is/analytics/${region}/api`;

			const res = await fetch(`${apiBase}/share/${sharePath}`);
			if (!res.ok) {
				throw new Error(`Failed to fetch share config: ${res.status}`);
			}
			const data = await res.json();

			umamiInternal = {
				baseUrl: apiBase,
				websiteId: data.websiteId,
				shareToken: data.token,
				shareId: data.shareId,
				isReady: true,
				initPromise: umamiInternal.initPromise,
			};

		} catch (e) {
			console.error("Umami Config Init Failed:", e);
			umamiInternal.initPromise = null as any;
			throw e;
		}
	})();

	return umamiInternal.initPromise;
}

export const GET: APIRoute = async ({ request }) => {
	const url = new URL(request.url);
	const pathsParam = url.searchParams.get("paths");
	
	console.log('[API] GET request received');
	console.log('[API] Raw paths parameter:', pathsParam);
	
	if (!pathsParam) {
		return new Response(JSON.stringify({ error: "Missing paths parameter" }), {
			status: 400,
		});
	}
	
	return fetchPageviews(pathsParam);
};

export const POST: APIRoute = async ({ request }) => {

	
	const textBody = await request.text();
	
	if (!textBody) {
		return new Response(JSON.stringify({ error: "Empty request body" }), {
			status: 400,
		});
	}
	
	try {
		const body = JSON.parse(textBody);
		const paths = body.paths;
		

		
		if (!paths || !Array.isArray(paths) || paths.length === 0) {
			return new Response(JSON.stringify({ error: "Missing or invalid paths array" }), {
				status: 400,
			});
		}
		
		return fetchPageviews(paths.join(','));
	} catch (error) {
		console.error('[API] POST request parse error:', error);
		return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
			status: 400,
		});
	}
};

async function fetchPageviews(pathsParam: string) {


	await initUmamiConfig();

	if (!umamiInternal.isReady) {
		return new Response(
			JSON.stringify({ error: "Umami not initialized" }),
			{ status: 500 }
		);
	}

	const pathList = pathsParam.split(",");


	try {
		const endAt = Date.now();
		const startAt = 0;

		const pageviewPromises = pathList.map(async (path) => {
			try {
				// 使用 stats 端点，添加 path 参数过滤特定页面
				const statsUrl = `${umamiInternal.baseUrl}/websites/${umamiInternal.websiteId}/stats?startAt=${startAt}&endAt=${endAt}&unit=hour&timezone=Asia%2FShanghai&path=${encodeURIComponent(path)}`;

				const response = await fetch(statsUrl, {
					headers: {
						"x-umami-share-context": "1",
						"x-umami-share-token": umamiInternal.shareToken,
					},
				});

				if (!response.ok) {
					console.error(
						`Umami API error: HTTP ${response.status}`
					);
					return { path, value: 0 };
				}

				const data = await response.json();


				// 使用过滤后的 pageviews
				const getValue = (field: any) =>
					typeof field === "object" ? field?.value || 0 : field || 0;
				const pageviews = getValue(data.pageviews);

				console.log("Umami local API : Pageviews for", path, "=", pageviews);

				return { path, value: pageviews };
			} catch (error) {
				console.error(`Error fetching umami stats for path ${path}:`, error);
				return { path, value: 0 };
			}
		});

		const results = await Promise.all(pageviewPromises);
		const pageviewsMap = Object.fromEntries(
			results.map(({ path, value }) => [path, value])
		);

		return new Response(JSON.stringify(pageviewsMap));
	} catch (error) {
		console.error("Umami pageviews fetch error:", error);
		return new Response(
			JSON.stringify({ error: "Failed to fetch pageviews" }),
			{ status: 500 }
		);
	}
}
