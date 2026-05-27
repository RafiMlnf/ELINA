<?php
require_once __DIR__ . '/config/database.php';
$db = getDB();

$r=$db->query('SELECT * FROM penempatan');
foreach($r as $p) {
    echo $p['id'].' | '.str_pad(substr($p['nama_perusahaan'], 0, 30), 30).' | is_active='.$p['is_active']."\n";
}
