<?php
declare(strict_types=1);

namespace Initearth\ThinkResponse;

use Initearth\ThinkResponse\exception\ApiExceptionRender;
use think\exception\Handle;
use think\Service as BaseService;

/**
 * think-response 服务：绑定统一异常渲染器、合并默认配置、注册语言包
 */
class Service extends BaseService
{
    public function register(): void
    {
        // 异常渲染走容器解析 think\exception\Handle，此处替换为统一渲染器
        $this->app->bind(Handle::class, ApiExceptionRender::class);

        $defaults = include __DIR__ . '/config/think-response.php';
        $user     = $this->app->config->get('think-response', []);
        $this->app->config->set(array_merge($defaults, $user), 'think-response');
    }

    public function boot(): void
    {
        $langFile = __DIR__ . '/lang/zh-cn.php';
        if (is_file($langFile)) {
            $this->app->lang->load($langFile);
        }
    }
}
