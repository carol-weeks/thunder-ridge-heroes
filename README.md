# Thunder Ridge Heroes

An accessible hero adventure for blind and sighted players, ages 4 to adult. Follow the story across Thunder Ridge and play 25 mini games: fighting and combat training, car racing, monster trucks, superheroes, dogs, and more. Everything is spoken and has sound, and every control works with a keyboard and a screen reader.

- Sign in with your player name; your progress is saved.
- Music and sound effects for every game.
- Made with GTK 3 (GJS) for Linux on NixOS.

## Run on NixOS

```
nix-build
./result/bin/thunder-ridge-heroes
```

## Tests

```
nix-shell -p nodejs --run "node tests/test_core.js"
```

## Windows and Android

- Windows: `nix-shell -p curl unzip zip nsis librsvg imagemagick python3 --run windows/build.sh` makes `windows/build/ThunderRidgeHeroes-Setup.exe`. Works with NVDA, JAWS and Narrator.
- Android: `cd mobile/android && nix-shell sdk.nix --run ./build.sh` makes `build/ThunderRidgeHeroes.apk`. Works with TalkBack. Keep `release.keystore` safe; it is not in git.
- Downloads are on the GitHub release page.

## License

GNU General Public License version 3 or later. See [LICENSE](LICENSE).
