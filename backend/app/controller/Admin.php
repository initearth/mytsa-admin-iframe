<?php
declare (strict_types = 1);

namespace app\controller;

use app\BaseController;
use Initearth\ThinkJwt\application\JwtService;

class Admin extends BaseController
{
	public function login()
	{
		$username = trim((string) $this->request->param('username', ''));
		$password = (string) $this->request->param('password', '');
		$accounts = config('debug.accounts') ?: [];

		if (
			$username === '' ||
			!isset($accounts[$username]) ||
			!hash_equals((string) $accounts[$username]['password'], $password)
		) {
			return json([
				'status'  => 'fail',
				'code'    => 401,
				'message' => '用户名或密码错误',
				'data'    => null,
				'error'   => null,
			], 401);
		}

		$account = $accounts[$username];
		$user = [
			'id'       => (int) ($account['id'] ?? 0),
			'username' => $username,
			'name'     => (string) ($account['name'] ?? $username),
			'group'    => (string) ($account['group'] ?? '调试用户'),
		];
		$jwt    = $this->app->make(JwtService::class);
		$issued = $jwt->issue($username, [
			'id'       => $user['id'],
			'username' => $user['username'],
			'name'     => $user['name'],
			'group'    => $user['group'],
		]);

		if ($issued->failed) {
			return json([
				'status'  => 'error',
				'code'    => $issued->code->code(),
				'message' => $issued->message ?: '令牌签发失败',
				'data'    => null,
				'error'   => null,
			], 500);
		}

		$token = (string) ($issued->data['access_token'] ?? '');

		return json([
			'status'  => 'success',
			'code'    => 0,
			'message' => '登录成功',
			'data'    => [
				'token'     => $token,
				'tokenType' => 'Bearer',
				'expiresIn' => (int) config('jwt.access_ttl', 3600),
				'user'      => $user,
			],
		]);
	}

	public function me()
	{
		$auth = $this->request->auth;
		$auth = is_array($auth) ? $auth : [];

		return json([
			'status'  => 'success',
			'code'    => 0,
			'message' => 'ok',
			'data'    => [
				'username' => (string) ($auth['username'] ?? 'admin'),
				'name'     => (string) ($auth['name'] ?? '超级管理员'),
				'group'    => (string) ($auth['group'] ?? '超级管理员组'),
			],
		]);
	}
}
