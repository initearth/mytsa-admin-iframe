<?php
declare (strict_types = 1);

namespace app\middleware;

use Closure;
use Initearth\ThinkJwt\application\JwtService;
use Initearth\ThinkJwt\contract\TokenExtractor;

class Auth
{
	public function __construct(
		private JwtService $jwt,
		private TokenExtractor $extractor,
	) {
	}

	public function handle($request, Closure $next)
	{
		$result = $this->jwt->verify($this->extractor->extract($request));

		if (!$result->successful) {
			return json([
				'status'  => 'fail',
				'code'    => 401,
				'message' => '登录状态无效或已过期',
				'data'    => null,
				'error'   => null,
			], 401)->header(['WWW-Authenticate' => 'Bearer']);
		}

		$request->__set('auth', $result->data ?? []);
		if ($result->claims !== null) {
			$request->__set('jwtClaims', $result->claims);
		}

		return $next($request);
	}
}
