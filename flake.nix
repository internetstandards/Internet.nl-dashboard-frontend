{
  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/566acc07c54dc807f91625bb286cb9b321b5f42a";
    utils.url = "github:numtide/flake-utils";
  };
  outputs = { self, nixpkgs, utils }: utils.lib.eachDefaultSystem (system:
    let
      pkgs = nixpkgs.legacyPackages.${system};
      nodejs = pkgs.nodejs_22;
      pnpm = pkgs.pnpm.override { inherit nodejs; };
      browsers = pkgs.playwright-driver.browsers.override {
        withFirefox = false;
        withWebkit = false;
        withChromiumHeadlessShell = false;
        withFfmpeg = false;
      };
    in
    {
      devShells.default = pkgs.mkShell {
        packages = with pkgs; [
          nodejs pnpm
          git gnupg gnumake bash ripgrep
          python313 uv
          pkg-config stdenv.cc libmysqlclient libxml2 xmlsec file
        ];
        env = {
          PLAYWRIGHT_BROWSERS_PATH = "${browsers}";
          PLAYWRIGHT_VERSION = pkgs.playwright-driver.version;
          PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD = "1";
          PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS = "true";
          UV_PYTHON_DOWNLOADS = "never";
          DASHBOARD_E2E_BASE_PYTHON = "${pkgs.python313}/bin/python3.13";
          PYTHONDONTWRITEBYTECODE = "1";
          MYSQLCLIENT_CFLAGS = "-I${pkgs.libmysqlclient.dev}/include/mariadb";
          MYSQLCLIENT_LDFLAGS = "-L${pkgs.libmysqlclient}/lib/mariadb -lmariadb";
          DYLD_LIBRARY_PATH = "${pkgs.file}/lib";
        };
        shellHook = ''
          export UV_CACHE_DIR="$PWD/.cache/uv"
          export NPM_CONFIG_CACHE="$PWD/.cache/npm"
          unset PLAYWRIGHT_EXECUTABLE_PATH
        '';
      };
      devShell = self.devShells.${system}.default;
    }
  );
}
