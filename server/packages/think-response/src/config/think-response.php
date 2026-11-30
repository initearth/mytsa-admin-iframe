<?php
// +----------------------------------------------------------------------
// | think-response 默认配置（可在应用 config/think-response.php 中覆盖同名键）
// +----------------------------------------------------------------------
use think\facade\Env;

return [
    // JWT 签名密钥（务必通过 .env 的 TOKEN_KEY 覆盖）
    'key'      => Env::get('TOKEN_KEY', 'debug-secret-key-please-set-TOKEN_KEY'),
    // 令牌有效期（秒），调试期 7200
    'ttl'      => (int) Env::get('TOKEN_TTL', 7200),
    // 签名校验时钟容忍（秒）
    'leeway'   => 60,
    // 签名算法
    'algo'     => 'HS256',
    // 令牌请求头
    'header'   => 'Authorization',
    // 令牌 scheme
    'scheme'   => 'Bearer',
    // 鉴权中间件白名单（支持尾部 * 前缀匹配）
    'whitelist' => [
        'api/login',
        'api/refresh',
    ],
];
