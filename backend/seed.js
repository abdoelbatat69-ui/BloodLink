const bcrypt = require('bcrypt'); const pool = require('./db');
(async () => {
  const hash = await bcrypt.hash('Demo@1234', 10);
  const u = [
    ['Admin BloodLink','admin@bloodlink.test','01000000000','admin','Cairo','Nasr City','O+'],
    ['Ahmed Hassan','ahmed@bloodlink.test','01011111111','donor','Cairo','Maadi','O-'],
    ['Mona Ali','mona@bloodlink.test','01022222222','donor','Giza','Dokki','A+'],
    ['Omar Khaled','omar@bloodlink.test','01033333333','donor','Alexandria','Smouha','B+'],
    ['Sara Mahmoud','sara@bloodlink.test','01044444444','donor','Cairo','Nasr City','AB+'],
    ['Youssef Adel','youssef@bloodlink.test','01055555555','recipient','Cairo','Heliopolis','A+'],
  ];
  const ids = [];
  for (const x of u) {
    const r = await pool.query('INSERT INTO users(full_name,email,phone,password_hash,role,governorate,city,blood_type) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id',
      [x[0],x[1],x[2],hash,x[3],x[4],x[5],x[6]]);
    ids.push(r.rows[0].id);
    if (x[3]==='donor') await pool.query('INSERT INTO donors(user_id,available,share_phone) VALUES($1,true,$2)',[r.rows[0].id, x[1].startsWith('ahmed')]);
  }
  const reqs = [
    [ids[5],'Demo Patient 1','A+',2,'Demo General Hospital','Cairo','Heliopolis','01099999991','critical','Demo data: surgery scheduled.',true],
    [ids[5],'Demo Patient 2','O-',1,'Demo University Hospital','Giza','Dokki','01099999992','urgent','Demo data.',false],
    [ids[5],'Demo Patient 3','B+',3,'Demo Medical Center','Alexandria','Smouha','01099999993','normal','Demo data.',true],
  ];
  for (const r of reqs) await pool.query('INSERT INTO blood_requests(requester_id,patient_name,blood_type,units,hospital,governorate,city,contact_phone,urgency,description,verified) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)', r);
  console.log('Seeded. All demo accounts use password: Demo@1234'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });