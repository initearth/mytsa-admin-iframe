<?php
declare(strict_types=1);

namespace Initearth\ThinkResponse\Auth;

use Firebase\JWT\ExpiredException;
use Firebase\JWT\JWT as FirebaseJwt;
use Firebase\JWT\Key;
use Initearth\ThinkResponse\enums\TokenErrorEnum;
use Initearth\ThinkResponse\exception\UnauthorizedException;
use Throwable;

/**
 * JWT 签发与解析（HS256，firebase/php-jwt）
 */
class Jwt
{
    protected static array $defaults = [
        'key'    => 'debug-secret-key-please-set-TOKEN_KEY',
        'ttl'    => 7200,
        'leeway' => 60,
        'algo'   => 'HS256',
    ];

    /**
     * 获取配置（应用上下文可用时读 think-response 配置域，否则用默认值）
     */
    public static function config(): array
    {
        try {
            $config = \think\facade\Config::get('think-response');
            if (is_array($config)) {
                return array_merge(self::$defaults, $config);
            }
        } catch (Throwable) {
            // 无应用上下文（测试环境）
        }
        return self::$defaults;
    }

    /**
     * 签发令牌
     *
     * @param int|string   $sub    主体标识（通常为用户 ID）
     * @param array        $claims 自定义声明
     * @return array{token: string, jti: string, expires_at: int, ttl: int}
     */
    public static function issue(int|string $sub, array $claims = []): array
    {
        $conf = self::config();
        $now  = time();
        $jti  = bin2hex(random_bytes(16));
        $payload = array_merge([
            'sub' => $sub,
            'iat' => $now,
            'nbf' => $now,
            'exp' => $now + (int) $conf['ttl'],
            'jti' => $jti,
        ], $claims);
        $token = FirebaseJwt::encode($payload, (string) $conf['key'], (string) ($conf['algo'] ?? 'HS256'));
        return [
            'token'      => $token,
            'jti'        => $jti,
            'expires_at' => $payload['exp'],
            'ttl'        => (int) $conf['ttl'],
        ];
    }

    /**
     * 解析并校验令牌
     *
     * @param bool $ignoreExpired 仅校验签名、忽略过期时间（用于 refresh）
     * @return array 载荷（sub/iat/nbf/exp/jti + 自定义声明）
     */
    public static function parse(string $token, bool $ignoreExpired = false): array
    {
        $conf = self::config();
        FirebaseJwt::$leeway = (int) ($conf['leeway'] ?? 0);
        try {
            $payload = (array) FirebaseJwt::decode($token, new Key((string) $conf['key'], (string) ($conf['algo'] ?? 'HS256')));
        } catch (ExpiredException) {
            if (!$ignoreExpired) {
                throw new UnauthorizedException(TokenErrorEnum::TOKEN_EXPIRED);
            }
            // 签名已在过期检查前验证通过，此处仅解出载荷
            $payload = self::payloadOf($token);
        } catch (Throwable) {
            throw new UnauthorizedException(TokenErrorEnum::TOKEN_INVALID);
        }
        return $payload;
    }

    /**
     * 刷新令牌：校验签名（忽略过期）后按原载荷重新签发
     */
    public static function refresh(string $token): array
    {
        $payload = self::parse($token, true);
        $claims  = $payload;
        unset($claims['iat'], $claims['nbf'], $claims['exp'], $claims['jti']);
        return self::issue($claims['sub'] ?? '', $claims);
    }

    /**
     * 解出载荷（不校验签名，仅供签名已验证后的过期令牌读取声明）
     */
    protected static function payloadOf(string $token): array
    {
        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            throw new UnauthorizedException(TokenErrorEnum::TOKEN_INVALID);
        }
        $json = base64_decode(strtr($parts[1], '-_', '+/'), true);
        $payload = json_decode((string) $json, true);
        if (!is_array($payload)) {
            throw new UnauthorizedException(TokenErrorEnum::TOKEN_INVALID);
        }
        return $payload;
    }
}
