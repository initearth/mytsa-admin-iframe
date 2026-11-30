<?php
declare(strict_types=1);

/**
 * think-response 契约测试（裸 PHP 断言脚本，不依赖 phpunit）
 *
 * 运行：php tests/run.php
 * 依赖 server/vendor/autoload.php（需先在 server/ 下执行 composer update）
 */

require __DIR__ . '/../../../vendor/autoload.php';

// 初始化应用上下文：Response::html() 依赖 Route::buildUrl() 与 think-view 引擎
(new \think\App(dirname(__DIR__, 3)))->initialize();

use Initearth\ThinkResponse\Auth\Jwt;
use Initearth\ThinkResponse\enums\HttpStatusCodeEnum;
use Initearth\ThinkResponse\enums\ResponseCodeEnum;
use Initearth\ThinkResponse\enums\TokenErrorEnum;
use Initearth\ThinkResponse\exception\UnauthorizedException;
use Initearth\ThinkResponse\middleware\AuthCheck;
use Initearth\ThinkResponse\Response;

$passed = 0;
$failed = [];

function check(bool $condition, string $name): void
{
    global $passed, $failed;
    if ($condition) {
        $passed++;
        echo "  ok    {$name}\n";
    } else {
        $failed[] = $name;
        echo "  FAIL  {$name}\n";
    }
}

function bodyOf($response): array
{
    return json_decode((string) $response->getContent(), true);
}

function statusCodeOf($response): int
{
    return (int) $response->getCode();
}

echo "== 信封结构 ==\n";

$resp  = Response::success(['id' => 1]);
$body  = bodyOf($resp);
check(statusCodeOf($resp) === 200, 'success HTTP 200');
check(array_keys($body) === ['status', 'code', 'message', 'data', 'error'], 'success 信封字段完整');
check($body['status'] === 'success', 'success status=success');
check($body['code'] === 0, 'success code=0');
check($body['data'] === ['id' => 1], 'success data 透传');
check($body['error'] === null, 'success error=null');

$resp  = Response::created(['name' => 'x']);
$body  = bodyOf($resp);
check(statusCodeOf($resp) === 201 && $body['status'] === 'success', 'created HTTP 201 + success');

$resp  = Response::noContent();
check(statusCodeOf($resp) === 204 && '' === (string) $resp->getContent(), 'noContent HTTP 204 无 body');

$resp  = Response::fail(400);
$body  = bodyOf($resp);
check(statusCodeOf($resp) === 400, 'fail HTTP 400');
check($body['status'] === 'fail', 'fail status=fail');
check($body['code'] === 400001, 'fail 默认业务码 CLIENT_PARAM_ERROR');
check(is_array($body['error']) && $body['error']['code'] === 400001, 'fail error 对象');
check($body['data'] === null, 'fail data=null');
check('' !== $body['message'], 'fail message 非空');

$resp  = Response::fail(422, ResponseCodeEnum::CLIENT_VALIDATE_ERROR, '字段不合法');
$body  = bodyOf($resp);
check(statusCodeOf($resp) === 422 && $body['code'] === 400002 && $body['message'] === '字段不合法', 'fail 422 自定义码与文案');

$resp  = Response::errorUnauthorized('认证令牌已过期', TokenErrorEnum::TOKEN_EXPIRED);
$body  = bodyOf($resp);
check(statusCodeOf($resp) === 401 && $body['code'] === 401001, 'errorUnauthorized 401 + 401001');

$resp  = Response::errorForbidden();
check(statusCodeOf($resp) === 403 && bodyOf($resp)['code'] === 403001, 'errorForbidden 403');
$resp  = Response::errorNotFound();
check(statusCodeOf($resp) === 404 && bodyOf($resp)['code'] === 404001, 'errorNotFound 404');
$resp  = Response::errorInternal();
check(statusCodeOf($resp) === 500 && bodyOf($resp)['code'] === 500001, 'errorInternal 500');

$resp  = Response::success(null)->header(['X-Debug' => '1']);
check($resp->getHeader('X-Debug') === '1', '响应头透传');

echo "== 业务码与本地化文案 ==\n";

check(ResponseCodeEnum::SERVICE_LOGIN_SUCCESS->value === 10000, 'SERVICE_LOGIN_SUCCESS=10000');
check(ResponseCodeEnum::SERVICE_LOGIN_ERROR->value === 10001, 'SERVICE_LOGIN_ERROR=10001');
check(ResponseCodeEnum::CLIENT_TOKEN_EXPIRED->desc() === '认证令牌已过期', '枚举兜底文案（无语言包上下文）');
check(HttpStatusCodeEnum::UNAUTHORIZED->desc() === '未授权', 'HTTP 枚举兜底文案');

echo "== EnumEnhance ==\n";

check(TokenErrorEnum::names() === ['TOKEN_MISSING', 'TOKEN_EXPIRED', 'TOKEN_INVALID'], 'names()');
check(TokenErrorEnum::values() === ['missing', 'expired', 'invalid'], 'values()');
check(TokenErrorEnum::hasValue('expired') && !TokenErrorEnum::hasValue('nope'), 'hasValue()');
$select = ResponseCodeEnum::toSelectArray();
check($select[0] === 'SUCCESS' && $select[401001] === 'CLIENT_TOKEN_EXPIRED', 'toSelectArray()');
$array = TokenErrorEnum::toArray();
check(count($array) === 3 && $array[0]['value'] === 'missing' && '' !== $array[0]['desc'], 'toArray()');
check(TokenErrorEnum::TOKEN_EXPIRED->is(TokenErrorEnum::TOKEN_EXPIRED), 'is(成员)');
check(TokenErrorEnum::TOKEN_EXPIRED->is('expired'), 'is(值)');
check(TokenErrorEnum::TOKEN_MISSING->in('missing', 'invalid'), 'in()');
check(!TokenErrorEnum::TOKEN_MISSING->in('expired'), 'in() 反例');

echo "== JWT ==\n";

$issued = Jwt::issue(42);
check(isset($issued['token'], $issued['jti'], $issued['expires_at']) && 7200 === $issued['ttl'], 'issue 返回结构');
$payload = Jwt::parse($issued['token']);
check(42 === $payload['sub'] && isset($payload['iat'], $payload['nbf'], $payload['exp'], $payload['jti']), 'parse 载荷完整');

try {
    Jwt::parse('not-a-token');
    check(false, '坏格式令牌应抛出');
} catch (UnauthorizedException $e) {
    check($e->getTokenError() === TokenErrorEnum::TOKEN_INVALID, '坏格式令牌 → TOKEN_INVALID');
}

$now = time();
$expired = Jwt::issue(7, ['iat' => $now - 200, 'nbf' => $now - 200, 'exp' => $now - 120]);
try {
    Jwt::parse($expired['token']);
    check(false, '过期令牌应抛出');
} catch (UnauthorizedException $e) {
    check($e->getTokenError() === TokenErrorEnum::TOKEN_EXPIRED, '过期令牌 → TOKEN_EXPIRED');
}

$refreshed = Jwt::refresh($expired['token']);
$rp = Jwt::parse($refreshed['token']);
check(7 === $rp['sub'] && $rp['exp'] > $now, 'refresh 忽略过期、按原载荷重签且新令牌可解析');
check($refreshed['jti'] !== $expired['jti'], 'refresh 产生新 jti');

// 篡改载荷（破坏签名）
[$h, $p, $s] = explode('.', $issued['token']);
$payloadJson = base64_decode(strtr($p, '-_', '+/'), true);
$payloadJson = str_replace('"sub":42', '"sub":43', $payloadJson);
$forged = $h . '.' . rtrim(strtr(base64_encode($payloadJson), '+/', '-_'), '=') . '.' . $s;
try {
    Jwt::parse($forged);
    check(false, '签名篡改应抛出');
} catch (UnauthorizedException $e) {
    check($e->getTokenError() === TokenErrorEnum::TOKEN_INVALID, '签名篡改 → TOKEN_INVALID');
}

$other = Jwt::issue('user-abc');
check(Jwt::parse($other['token'])['sub'] === 'user-abc', '字符串 sub 支持');

echo "== 白名单匹配 ==\n";

$wl = ['login', 'refresh', 'debug/*'];
check(AuthCheck::inWhitelist('login', $wl), '精确匹配');
check(AuthCheck::inWhitelist('/login/', $wl), '斜杠归一化');
check(AuthCheck::inWhitelist('debug/sleep', $wl), '尾部 * 前缀匹配');
check(!AuthCheck::inWhitelist('secure', $wl), '非白名单不匹配');
check(!AuthCheck::inWhitelist('', $wl), '空路径不匹配');

echo "== 静态跳转页 ==\n";

$resp = Response::html('admin/login', '登录成功，正在跳转', 2);
$html = (string) $resp->getContent();
check(statusCodeOf($resp) === 200, 'html HTTP 200');
check(!str_contains($html, '://') && str_contains($html, 'admin/login'), 'html 经 buildUrl 生成的站内地址');
check(str_contains($html, 'http-equiv="refresh"') && str_contains($html, '2;url='), 'html meta refresh 注入等待秒数');
check(str_contains($html, '登录成功，正在跳转'), 'html 自定义文案');
check(str_contains($html, '#16b777') && str_contains($html, '&#10004;'), '成功模板（绿色主题）');

$resp = Response::html('admin/login', '登录已过期', 3, false);
$html = (string) $resp->getContent();
check(str_contains($html, '#cf222e') && str_contains($html, '&#10006;'), '失败模板（红色主题）');
check(str_contains($html, '登录已过期'), '失败模板自定义文案');
check(!str_contains($html, '<script'), 'html 无内联脚本依赖');

$resp = Response::html('index/index');
check(str_contains((string) $resp->getContent(), '操作成功'), 'html 默认文案');

// 仅支持 Route::buildUrl() 可生成的地址：拒绝空地址、查询参数、外部与协议相对地址
foreach (['', '   ', 'admin/login?id=1&tab=2', 'admin/login?back=https://evil.com', 'https://evil.example.com/x', '//evil.example.com', 'javascript:alert(1)'] as $bad) {
    try {
        Response::html($bad);
        check(false, '拒绝非法跳转地址 ' . var_export($bad, true));
    } catch (\InvalidArgumentException) {
        check(true, '拒绝非法跳转地址 ' . var_export($bad, true));
    }
}

// 数组形式 ['路由标识', ['参数' => 值]]，等价 url('index/index', ['id' => 3])
$resp = Response::html(['index/index', ['id' => 3]]);
$html = (string) $resp->getContent();
check(str_contains($html, '?id=3'), '数组形式支持路由标识 + 参数数组');
check(!str_contains($html, '&amp;amp;'), '数组形式无双重转义');

$resp = Response::html(['admin/login', ['back' => 'index/index']]);
check(str_contains((string) $resp->getContent(), 'back='), '数组形式多参数');

// 非法数组形状
foreach ([[['id' => 3]], ['index/index'], ['index/index', 'id=3'], ['index/index', ['id' => 3], 'extra']] as $bad) {
    try {
        Response::html($bad);
        check(false, '拒绝非法数组地址 ' . var_export($bad, true));
    } catch (\InvalidArgumentException) {
        check(true, '拒绝非法数组地址 ' . var_export($bad, true));
    }
}

echo "\n结果：{$passed} 项通过，" . count($failed) . " 项失败\n";
if ($failed) {
    exit(1);
}
