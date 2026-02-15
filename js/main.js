/* Wanderwords — start-up. The layers, lowest first (each only uses the ones before it):
   content/  the built-in course          domain/  pure rules: course, progress, answers
   services/ storage, database, audio     ui/      the screens        main.js  wires them together */
ContentRepo.boot();   // use the cached course from the database straight away, refresh it in the background
drawHud();
route();
Cloud.boot();         // sign-in and progress sync
