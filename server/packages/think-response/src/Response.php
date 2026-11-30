<?php
declare(strict_types=1);

namespace Initearth\ThinkResponse;

use Initearth\ThinkResponse\enums\HttpStatusCodeEnum;
use Initearth\ThinkResponse\enums\ResponseCodeEnum;
use Initearth\ThinkResponse\enums\TokenErrorEnum;
use think\Response as ThinkResponse;

/**
 * 统一响应封装（restful 严格模式）
 *
 * 成功：2xx 状态码 + { status: success, code, message, data, error: null }
 * 失败：4xx/5xx 状态码 + { status: fail, code, message, data: null, error }
 */
class Response
{
    /**
     * 成功响应（HTTP 200）
     */
    public static function success(mixed $data = null, ResponseCodeEnum|int|null $code = null, ?string $message = null, array $headers = []): ThinkResponse
    {
        [$code, $message] = self::resolveCode($code ?? ResponseCodeEnum::SUCCESS, $message);
        return self::json(self::envelope('success', $code, $message, $data, null), 200, $headers);
    }

    /**
     * 成功响应（HTTP 201），语义化别名
     */
    public static function ok(mixed $data = null, ResponseCodeEnum|int|null $code = null, ?string $message = null, array $headers = []): ThinkResponse
    {
        return self::success($data, $code, $message, $headers);
    }

    /**
     * 创建成功（HTTP 201）
     */
    public static function created(mixed $data = null, ResponseCodeEnum|int|null $code = null, ?string $message = null, array $headers = []): ThinkResponse
    {
        [$code, $message] = self::resolveCode($code ?? ResponseCodeEnum::SUCCESS, $message);
        return self::json(self::envelope('success', $code, $message, $data, null), 201, $headers);
    }

    /**
     * 无内容（HTTP 204，严格模式不输出 body）
     */
    public static function noContent(array $headers = []): ThinkResponse
    {
        return ThinkResponse::create('', 'html', 204)->header($headers);
    }

    /**
     * 基于 topthink/think-view 的静态跳转页（提示 + N 秒后 meta refresh 自动跳转）
     *
     * @param string|array $url 跳转目标，仅支持 Route::buildUrl() 可生成的地址：
     *                          - 字符串：纯路由标识（'控制器/操作'、'[路由名]'），
     *                            不支持携带查询参数（如 '控制器/操作?id=1'）
     *                          - 数组：['路由标识', ['参数' => 值]]，等价 url('index/index', ['id' => 3])
     *                          不能为空，显式拒绝外部地址，避免开放重定向
     * @param string|null $message 提示文案（null 时按 $success 取默认文案）
     * @param int    $wait      等待秒数（0 表示不自动跳转，仅显示链接）
     * @param bool   $success   成功/失败样式
     */
    public static function html(string|array $url, ?string $message = null, int $wait = 3, bool $success = true, int $httpStatus = 200, array $headers = []): ThinkResponse
    {
        $target = self::buildJumpUrl($url);
        $vars = [
            'url'     => htmlspecialchars($target, ENT_QUOTES, 'UTF-8'),
            'message' => htmlspecialchars($message ?? ($success ? '操作成功' : '操作失败'), ENT_QUOTES, 'UTF-8'),
            'wait'    => max(0, $wait),
            'success' => $success,
        ];

        try {
            $html = self::renderJump($vars, self::jumpTemplate($success));
        } catch (\Throwable) {
            // 渲染不可用时降级为内联静态跳转页
            $html = self::fallbackHtml($vars);
        }

        return ThinkResponse::create($html, 'html', $httpStatus)->header($headers);
    }

    /**
     * 跳转地址必须由 Route::buildUrl() 生成，统一解析为站内地址；
     * 字符串形式仅接受纯路由标识（'控制器/操作'、'[路由名]'），拒绝查询参数；
     * 数组形式 ['路由标识', ['参数' => 值]] 由 buildUrl 编码拼接参数；
     * 显式拒绝空地址、外部地址与协议相对地址
     */
    protected static function buildJumpUrl(string|array $url): string
    {
        $route = $url;
        $vars = [];
        if (is_array($url)) {
            if (2 === count($url) && isset($url[0]) && is_string($url[0]) && is_array($url[1] ?? null)) {
                [$route, $vars] = $url;
            } else {
                throw new \InvalidArgumentException(
                    'Response::html() 数组形式跳转地址仅支持 [\'路由标识\', [\'参数\' => \'值\']]: '
                    . var_export($url, true)
                );
            }
        }

        $trimmed = ltrim($route);
        // 空地址不是合法路由标识，且 buildUrl('') 会静默解析成站内首页，必须显式拒绝；
        // 路由标识不会携带 URI scheme，任何 scheme 前缀（https:、javascript:、data: 等）一律拒绝；
        // 字符串形式的查询参数（?a=b）不支持，参数请使用数组形式传递
        if ($trimmed === '' || str_contains($trimmed, '?') || preg_match('#^[a-z][a-z0-9+.\-]*:#i', $trimmed) || str_starts_with($trimmed, '//')) {
            throw new \InvalidArgumentException('Response::html() 仅支持 Route::buildUrl() 可生成的路由地址，拒绝非法地址: ' . var_export($route, true));
        }

        try {
            $target = (string) \think\facade\Route::buildUrl($route, $vars);
        } catch (\Throwable $e) {
            throw new \InvalidArgumentException('无法通过 Route::buildUrl() 解析跳转地址: ' . var_export($route, true), 0, $e);
        }

        // 目标路径部分不得含 ://（开放重定向防护）
        $path = explode('?', $target, 2)[0];
        if (str_contains($path, '://')) {
            throw new \InvalidArgumentException('Response::html() 仅支持站内跳转地址: ' . $target);
        }
        return $target;
    }

    /**
     * 解析跳转页模板路径：成功/失败各一个模板，
     * 优先 think-response.jump.success / jump.error 配置，
     * 配置缺失、文件不存在或应用上下文不可用时回退包内置模板
     */
    protected static function jumpTemplate(bool $success): string
    {
        $default = $success
            ? __DIR__ . '/view/success.html'
            : __DIR__ . '/view/error.html';
        $key = $success ? 'success' : 'error';

        try {
            $template = \think\facade\Config::get('think-response.jump.' . $key);
            if (is_string($template) && '' !== $template && is_file($template)) {
                return $template;
            }
        } catch (\Throwable) {
            // 应用上下文不可用（裸环境）
        }
        return $default;
    }

    /**
     * 渲染跳转模板：应用 Think 引擎可用则复用（共享模板缓存配置），
     * 否则自建 think\Template 实例（不依赖应用上下文）
     */
    protected static function renderJump(array $vars, string $templateFile): string
    {
        try {
            $view = \think\facade\View::engine();
            if ($view instanceof \think\view\driver\Think) {
                return \think\facade\View::fetch($templateFile, $vars);
            }
        } catch (\Throwable) {
            // 应用上下文不可用或引擎非 Think，走自建实例
        }

        $cachePath = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'think-response-template' . DIRECTORY_SEPARATOR;
        if (!is_dir($cachePath) && !mkdir($cachePath, 0775, true)) {
            throw new \RuntimeException('模板缓存目录创建失败');
        }

        ob_start();
        try {
            (new \think\Template([
                'view_dir'  => dirname($templateFile) . DIRECTORY_SEPARATOR,
                'cache_path' => $cachePath,
            ]))->fetch($templateFile, $vars);
            return (string) ob_get_clean();
        } catch (\Throwable $e) {
            ob_end_clean();
            throw $e;
        }
    }

    protected static function fallbackHtml(array $vars): string
    {
        $meta = $vars['wait'] > 0 ? '<meta http-equiv="refresh" content="' . $vars['wait'] . ';url=' . $vars['url'] . '" />' : '';
        return '<!DOCTYPE html><html lang="zh-cn"><head><meta charset="utf-8">' . $meta
            . '<title>' . $vars['message'] . '</title></head><body style="font-family:sans-serif;text-align:center;padding-top:80px">'
            . '<h1>' . $vars['message'] . '</h1><p>' . $vars['wait'] . ' 秒后自动跳转，'
            . '<a href="' . $vars['url'] . '">点击这里立即跳转</a></p></body></html>';
    }

    /**
     * 通用失败响应，$httpStatus 必须是 4xx/5xx
     */
    public static function fail(int $httpStatus = 400, HttpStatusCodeEnum|ResponseCodeEnum|int|null $code = null, ?string $message = null, mixed $data = null, array $headers = []): ThinkResponse
    {
        if ($httpStatus < 400) {
            $httpStatus = 400;
        }
        if (null === $code) {
            $code = self::defaultBizCode($httpStatus);
        }
        [$code, $message] = self::resolveCode($code, $message, $httpStatus);
        $error = [
            'code'    => $code,
            'message' => $message,
        ];
        return self::json(self::envelope('fail', $code, $message, $data, $error), $httpStatus, $headers);
    }

    public static function errorBadRequest(?string $message = null, ResponseCodeEnum|int|null $code = null, array $headers = []): ThinkResponse
    {
        return self::fail(400, $code ?? ResponseCodeEnum::CLIENT_PARAM_ERROR, $message, null, $headers);
    }

    public static function errorUnauthorized(?string $message = null, TokenErrorEnum|ResponseCodeEnum|int|null $code = null, array $headers = []): ThinkResponse
    {
        if ($code instanceof TokenErrorEnum) {
            $code = self::tokenBizCode($code);
        }
        return self::fail(401, $code ?? ResponseCodeEnum::CLIENT_TOKEN_INVALID, $message, null, $headers);
    }

    public static function errorForbidden(?string $message = null, ResponseCodeEnum|int|null $code = null, array $headers = []): ThinkResponse
    {
        return self::fail(403, $code ?? ResponseCodeEnum::CLIENT_FORBIDDEN, $message, null, $headers);
    }

    public static function errorNotFound(?string $message = null, ResponseCodeEnum|int|null $code = null, array $headers = []): ThinkResponse
    {
        return self::fail(404, $code ?? ResponseCodeEnum::CLIENT_NOT_FOUND, $message, null, $headers);
    }

    public static function errorInternal(?string $message = null, ResponseCodeEnum|int|null $code = null, array $headers = []): ThinkResponse
    {
        return self::fail(500, $code ?? ResponseCodeEnum::SERVER_ERROR, $message, null, $headers);
    }

    /**
     * 构造统一信封
     */
    protected static function envelope(string $status, int $code, string $message, mixed $data, mixed $error): array
    {
        return [
            'status'  => $status,
            'code'    => $code,
            'message' => $message,
            'data'    => $data,
            'error'   => $error,
        ];
    }

    protected static function json(array $payload, int $httpStatus, array $headers = []): ThinkResponse
    {
        return ThinkResponse::create($payload, 'json', $httpStatus)->header($headers);
    }

    /**
     * 解析业务码与描述文案（枚举优先，语言包可用时优先走语言包）
     *
     * @return array{0: int, 1: string}
     */
    protected static function resolveCode(ResponseCodeEnum|TokenErrorEnum|HttpStatusCodeEnum|int $code, ?string $message, int $httpStatus = 200): array
    {
        $value = $code instanceof \BackedEnum ? $code->value : (int) $code;
        if (null === $message) {
            $message = $code instanceof \BackedEnum && method_exists($code, 'desc')
                ? $code->desc()
                : self::httpDesc($httpStatus);
        }
        return [$value, $message];
    }

    protected static function defaultBizCode(int $httpStatus): int
    {
        return match (true) {
            401 === $httpStatus     => ResponseCodeEnum::CLIENT_TOKEN_INVALID->value,
            403 === $httpStatus     => ResponseCodeEnum::CLIENT_FORBIDDEN->value,
            404 === $httpStatus     => ResponseCodeEnum::CLIENT_NOT_FOUND->value,
            $httpStatus >= 500      => ResponseCodeEnum::SERVER_ERROR->value,
            default                 => ResponseCodeEnum::CLIENT_PARAM_ERROR->value,
        };
    }

    protected static function tokenBizCode(TokenErrorEnum $error): int
    {
        return match ($error) {
            TokenErrorEnum::TOKEN_MISSING => ResponseCodeEnum::CLIENT_TOKEN_MISSING->value,
            TokenErrorEnum::TOKEN_EXPIRED => ResponseCodeEnum::CLIENT_TOKEN_EXPIRED->value,
            TokenErrorEnum::TOKEN_INVALID => ResponseCodeEnum::CLIENT_TOKEN_INVALID->value,
        };
    }

    protected static function httpDesc(int $httpStatus): string
    {
        try {
            $case = HttpStatusCodeEnum::from($httpStatus);
            return method_exists($case, 'desc') ? $case->desc() : $case->name;
        } catch (\ValueError) {
            return 'HTTP ' . $httpStatus;
        }
    }
}
