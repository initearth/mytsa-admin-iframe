<?php
declare(strict_types=1);

namespace Initearth\ThinkResponse\exception;

use Initearth\ThinkResponse\enums\TokenErrorEnum;
use RuntimeException;

/**
 * 未授权异常（携带 TokenErrorEnum，交由 ApiExceptionRender 渲染 401 信封）
 */
class UnauthorizedException extends RuntimeException
{
    public function __construct(protected TokenErrorEnum $tokenError, ?string $message = null)
    {
        parent::__construct($message ?? $tokenError->desc(), 401);
    }

    public function getTokenError(): TokenErrorEnum
    {
        return $this->tokenError;
    }
}
