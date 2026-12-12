# SPDX-License-Identifier: GPL-3.0-or-later
{ lib, stdenv, gjs, gtk3, gobject-introspection, wrapGAppsHook3, gst_all_1, at-spi2-core
, gsettings-desktop-schemas, speechd, procps }:

stdenv.mkDerivation {
  pname = "thunder-ridge-heroes";
  version = "1.0.0";
  src = lib.cleanSourceWith {
    src = ./.;
    filter = p: t: !(builtins.elem (baseNameOf p) [ "result" "build" ".git" ]);
  };

  nativeBuildInputs = [ wrapGAppsHook3 gobject-introspection ];
  buildInputs = [
    gjs gtk3 at-spi2-core gsettings-desktop-schemas
    gst_all_1.gstreamer gst_all_1.gst-plugins-base gst_all_1.gst-plugins-good
  ];

  dontBuild = true;
  installPhase = ''
    runHook preInstall
    d=$out/share/thunder-ridge-heroes
    mkdir -p $d/www $d/linux $out/bin
    cp www/games.js www/audio.js www/engine.js $d/www/
    cp linux/main.js $d/linux/
    cat > $out/bin/thunder-ridge-heroes <<SH
    #!${stdenv.shell}
    exec ${gjs}/bin/gjs $d/linux/main.js "\$@"
    SH
    chmod +x $out/bin/thunder-ridge-heroes
    install -Dm644 data/org.sona.ThunderRidgeHeroes.desktop $out/share/applications/org.sona.ThunderRidgeHeroes.desktop
    install -Dm644 data/org.sona.ThunderRidgeHeroes.svg $out/share/icons/hicolor/scalable/apps/org.sona.ThunderRidgeHeroes.svg
    runHook postInstall
  '';
  preFixup = ''
    gappsWrapperArgs+=(--prefix PATH : ${lib.makeBinPath [ speechd procps ]})
  '';

  meta = {
    description = "Accessible hero adventure with 25 mini games, for blind and sighted players aged 4 to adult";
    license = lib.licenses.gpl3Plus;
    mainProgram = "thunder-ridge-heroes";
    platforms = lib.platforms.linux;
  };
}
