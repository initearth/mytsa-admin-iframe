<?php
declare(strict_types=1);

namespace app\admin\controller;

use app\BaseController;
use Initearth\ThinkResponse\Auth\Jwt;
use think\Request;

/**
 * admin 应用页面入口（后台调试）：
 * 复用前端 src/ 资源（部署于 server/public/static/），提供登录页与主界面跳转逻辑
 */
class Index extends BaseController
{
    /** 主界面（index.html 对应的前端主框架页） */
    private const PAGE_HOME  = '/static/panel.html';
    /** 登录页 */
    private const PAGE_LOGIN = '/static/login.html';

    /**
     * GET /admin：入口页。
     * Cookie 中存在有效 JWT 时进入主界面，否则跳转登录页。
     */
    public function index(Request $request)
    {
        if ($this->isDebugLogin($request)) {
            return redirect(self::PAGE_HOME);
        }
        return redirect(self::PAGE_LOGIN);
    }

    /**
     * GET /admin/login：登录页
     */
    public function login()
    {
        return redirect(self::PAGE_LOGIN);
    }

    /**
     * 校验调试登录态（Cookie 携带的 JWT）
     */
    protected function isDebugLogin(Request $request): bool
    {
        $token = (string) $request->cookie('mytsa-token', '');
        if ('' === $token) {
            return false;
        }
        try {
            Jwt::parse($token);
            return true;
        } catch (\Throwable) {
            return false;
        }
    }
}
