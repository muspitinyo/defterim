// Tek adres: telefonda raf görünümü, iPad'de ve bilgisayarda oda açılır
if (matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 700) location.replace('telefon.html');
