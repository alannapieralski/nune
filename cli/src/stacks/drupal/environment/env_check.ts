type EnvCheck = {
  name: string;
  ok: boolean;
  detail: string;
  fix?: string;
};

const COMPOSER_INSTALL_FIX = 'composer install in the container';

function passedCheck(name: string, detail: string): EnvCheck {
  return {
    name,
    ok: true,
    detail,
  };
}

function failedCheck(name: string, detail: string, fix?: string): EnvCheck {
  return {
    name,
    ok: false,
    detail,
    fix,
  };
}

export {
  COMPOSER_INSTALL_FIX,
  failedCheck,
  passedCheck,
  type EnvCheck,
};
