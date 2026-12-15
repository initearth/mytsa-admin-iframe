import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// 本项目为 Layui 经典静态模板（非 ESM 模块体系），
// 因此 Vite 仅作为开发服务器（提供实时刷新），构建交由 scripts/build.mjs 完成静态拷贝。

// 开发服务器默认启用本地 Mock API，数据文件位于项目根目录 mock/，不会进入 dist。
// 需要接入真实后端时使用 VITE_MOCK_API=0 npm run dev 关闭。
const useMockApi = process.env.VITE_MOCK_API !== '0';
const mockFile = fileURLToPath(new URL('./mock/api.json', import.meta.url));
const mockData = useMockApi ? JSON.parse(readFileSync(mockFile, 'utf8')) : null;

function sendJson(res, status, payload) {
	const body = JSON.stringify(payload);
	res.statusCode = status;
	res.setHeader('Content-Type', 'application/json; charset=utf-8');
	res.setHeader('Cache-Control', 'no-store');
	res.end(body);
}

function success(data, message = 'ok') {
	return { status: 'success', code: 0, message, data };
}

function failure(res, status, message) {
	res.setHeader('WWW-Authenticate', 'Bearer');
	sendJson(res, status, {
		status: 'fail',
		code: status,
		message,
		data: null,
		error: null,
	});
}

function readBody(req) {
	return new Promise((resolve, reject) => {
		const chunks = [];
		req.on('data', (chunk) => chunks.push(chunk));
		req.on('end', () => {
			const raw = Buffer.concat(chunks).toString('utf8');
			if (raw === '') {
				resolve({});
				return;
			}
			try {
				resolve(JSON.parse(raw));
			} catch (error) {
				reject(error);
			}
		});
		req.on('error', reject);
	});
}

function mockApi() {
	return {
		name: 'mytsa-mock-api',
		configureServer(server) {
			if (!useMockApi) {
				return;
			}

			server.middlewares.use(async (req, res, next) => {
				const url = new URL(req.url || '/', 'http://localhost');
				const path = url.pathname;

				if (path === '/api/health' && req.method === 'GET') {
					sendJson(res, 200, success({ service: 'mytsa-mock-api' }));
					return;
				}

				if (path === '/admin/login' && req.method === 'POST') {
					let body;
					try {
						body = await readBody(req);
					} catch (error) {
						sendJson(res, 400, {
							status: 'fail',
							code: 400,
							message: '请求格式错误',
							data: null,
							error: null,
						});
						return;
					}

					const username = String(body.username || '').trim();
					const password = String(body.password || '');
					const account = mockData.accounts[username];
					if (!account || account.password !== password) {
						failure(res, 401, '用户名或密码错误');
						return;
					}

					const user = {
						id: account.id,
						username,
						name: account.name,
						group: account.group,
					};
					sendJson(
						res,
						200,
						success(
							{
								token: `mock-token-${username}`,
								tokenType: 'Bearer',
								expiresIn: 3600,
								user,
							},
							'登录成功'
						)
					);
					return;
				}

				const protectedPaths = ['/admin/me', '/api/dashboard', '/api/user.json'];
				if (!protectedPaths.includes(path)) {
					next();
					return;
				}
				if (req.method !== 'GET') {
					next();
					return;
				}

				const auth = String(req.headers.authorization || '');
				const match = /^Bearer mock-token-(admin|demo)$/.exec(auth);
				if (!match) {
					failure(res, 401, '登录状态无效或已过期');
					return;
				}

				if (path === '/admin/me') {
					const username = match[1];
					const account = mockData.accounts[username];
					sendJson(
						res,
						200,
						success({
							username,
							name: account.name,
							group: account.group,
						})
					);
					return;
				}

				if (path === '/api/dashboard') {
					sendJson(res, 200, success(mockData.dashboard));
					return;
				}

				sendJson(res, 200, {
					code: 0,
					msg: '',
					count: mockData.users.length,
					data: mockData.users,
				});
			});
		},
	};
}

export default defineConfig({
	root: 'src',
	base: './',
	plugins: useMockApi ? [mockApi()] : [],
	server: {
		port: 5173,
		strictPort: true,
		open: false,
	},
	preview: {
		port: 4173,
		strictPort: true,
	},
});
