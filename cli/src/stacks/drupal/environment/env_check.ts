type EnvCheck = {
  name: string;
  ok: boolean;
  detail: string;
  fix?: string;
};

const COMPOSER_INSTALL_FIX = 'composer install in the container';

export {
  COMPOSER_INSTALL_FIX,
  type EnvCheck,
};
