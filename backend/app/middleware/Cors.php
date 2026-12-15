<?php
declare (strict_types = 1);

namespace app\middleware;

use Closure;

class Cors
{
	public function handle($request, Closure $next)
	{
		if (strtoupper((string) $request->method()) === 'OPTIONS') {
			return response('', 204)->header($this->headers($request));
		}

		return $next($request)->header($this->headers($request));
	}

	private function headers($request): array
	{
		$origin = (string) $request->header('Origin', '');

		return [
			'Access-Control-Allow-Origin'      => $origin !== '' ? $origin : '*',
			'Access-Control-Allow-Credentials' => 'true',
			'Access-Control-Allow-Headers'     => 'Authorization, Content-Type, Accept, Origin, X-Requested-With',
			'Access-Control-Allow-Methods'     => 'GET, POST, OPTIONS',
			'Access-Control-Max-Age'           => '86400',
			'Vary'                             => 'Origin',
		];
	}
}
