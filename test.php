<?php
$db = new PDO('mysql:host=localhost;dbname=pkltracker_elina', 'root', '');
$s = $db->query("SHOW COLUMNS FROM siswa");
foreach($s as $r) echo $r['Field']."\n";
