# Stretch Break: voice scripts for ElevenLabs

One line = one clip. Save each clip as **MP3** with the exact filename shown, into:

- `audio/th/` for Thai
- `audio/en/` for English

(e.g. `audio/th/tilt.mp3`, `audio/en/tilt.mp3`). Upload the folders to the root of the repo. Any clip that is missing falls back to the phone's built-in voice automatically, so you can add them a few at a time.

Tips: keep each clip short (pose clips 4–8 s, others 1–3 s), same voice and speed for every clip, no music, trim silence at the start.

## When each clip plays

| Moment | Clips played in order |
|---|---|
| First pose of a round | `start` → `left` / `right` (two-sided poses only) → `<pose>` |
| Every later pose | `next` → `left` / `right` → `<pose>` |
| Halfway through a pose | `<pose>-hold` |
| Last 3 seconds | `count-3`, `count-2`, `count-1` |
| Round finished | `done` → `medal-bronze` / `medal-silver` / `medal-gold` (only when a new medal is earned) |
| Eye break / end of it | `eye`, then `eye-done` |
| Water reminder | `water` |
| Voice guide switched on | `voice-on` |

## Generic clips

| File | Thai | English |
|---|---|---|
| start.mp3 | ได้เวลายืดเส้นแล้ว เริ่มกันเลย | Time to stretch. Let's begin. |
| next.mp3 | ท่าต่อไป | Next pose. |
| left.mp3 | ข้างซ้าย | Left side. |
| right.mp3 | ข้างขวา | Right side. |
| count-3.mp3 | สาม | Three |
| count-2.mp3 | สอง | Two |
| count-1.mp3 | หนึ่ง | One |
| done.mp3 | เยี่ยมมาก! ครบรอบแล้ว | Great job! Round complete. |
| medal-bronze.mp3 | ได้เหรียญทองแดงวันนี้! | You earned a bronze medal today! |
| medal-silver.mp3 | ได้เหรียญเงินวันนี้! | You earned a silver medal today! |
| medal-gold.mp3 | ได้เหรียญทองวันนี้! | You earned a gold medal today! |
| eye.mp3 | พักสายตา 20 วินาที มองไปไกลๆ ประมาณ 6 เมตร | Rest your eyes for 20 seconds. Look at something about 6 metres away. |
| eye-done.mp3 | เรียบร้อย กลับไปทำงานต่อได้ | Done. Back to work. |
| water.mp3 | ได้เวลาดื่มน้ำ ดื่มสักแก้วนะ | Time for water. Have a glass. |
| voice-on.mp3 | เปิดเสียงบรรยายนำท่าแล้ว | Voice guide is on. |

## Pose clips (20 poses)

`<pose>.mp3` = pose name + how to do it. `<pose>-hold.mp3` = encouragement halfway through.

| File | Thai | English |
|---|---|---|
| tilt.mp3 | เอียงคอด้านข้าง เอียงหูเข้าหาไหล่ ไหล่ไม่ยก | Side neck tilt. Bring your ear toward your shoulder, keep your shoulders down. |
| tilt-hold.mp3 | หายใจลึกๆ ปล่อยไหล่ให้สบาย | Breathe deeply and let your shoulders relax. |
| tuck.mp3 | เก็บคาง ดันคางถอยหลังตรงๆ ค้างไว้สามวินาที ทำห้าครั้ง | Chin tuck. Pull your chin straight back, hold for three seconds. Five times. |
| tuck-hold.mp3 | ศีรษะตรง สายตามองไปข้างหน้า | Keep your head level and eyes forward. |
| look.mp3 | หันหน้ามองไหล่ หันช้าๆ จนรู้สึกตึงพอดี | Look over your shoulder. Turn slowly until you feel a gentle stretch. |
| look-hold.mp3 | ค้างไว้ ไม่ต้องฝืน | Hold it there, no forcing. |
| twist.mp3 | บิดตัวขณะนั่ง จับพนักเก้าอี้ แล้วบิดลำตัวช้าๆ | Seated twist. Hold the back of your chair and rotate slowly. |
| twist-hold.mp3 | หลังตรง หายใจออกแล้วบิดเพิ่มอีกนิด | Sit tall, breathe out and turn a little more. |
| reach.mp3 | ยืดแขนเหนือศีรษะ ประสานมือ แล้วดันฝ่ามือขึ้น | Overhead reach. Interlace your fingers and push your palms up. |
| reach-hold.mp3 | ยืดตัวให้สูงขึ้นอีกนิด | Reach a little taller. |
| squeeze.mp3 | บีบสะบัก ดึงสะบักเข้าหากัน เปิดอก ค้างสองวินาที ทำสิบครั้ง | Shoulder blade squeeze. Pull your shoulder blades together, hold two seconds. Ten times. |
| squeeze-hold.mp3 | ดีมาก อีกครึ่งทาง | Nice, halfway there. |
| bendDown.mp3 | ยืดหลังข้อมือ เหยียดแขน คว่ำมือ ใช้อีกมือดึงนิ้วลง | Wrist extensor stretch. Arm straight, palm down, gently pull your fingers down. |
| bendDown-hold.mp3 | ดึงเบาๆ รู้สึกตึงแต่ไม่เจ็บ | Gentle pull, a stretch but no pain. |
| bendUp.mp3 | ยืดข้อมือด้านใน เหยียดแขน หงายมือ ใช้อีกมือดึงนิ้วลง | Wrist flexor stretch. Arm straight, palm up, gently pull your fingers down. |
| bendUp-hold.mp3 | ข้อศอกเหยียดตรง หายใจสบายๆ | Keep your elbow straight and breathe easy. |
| fist.mp3 | กำ แบ มือ กำให้แน่น แล้วกางนิ้วให้สุด ทำสิบครั้ง | Fist and spread. Make a tight fist, then spread your fingers wide. Ten times. |
| fist-hold.mp3 | กางนิ้วให้กว้างที่สุด | Spread your fingers as wide as you can. |
| roll.mp3 | หมุนไหล่ หมุนไหล่ไปข้างหลังช้าๆ ทำสิบรอบ | Shoulder rolls. Roll your shoulders backward slowly. Ten times. |
| roll-hold.mp3 | หมุนให้เป็นวงกว้าง ช้าๆ | Make big, slow circles. |
| levator.mp3 | ยืดบ่าบน ก้มหน้าเฉียงมองรักแร้ ใช้มือช่วยกดศีรษะเบาๆ | Upper shoulder stretch. Look down toward your armpit and gently press your head with your hand. |
| levator-hold.mp3 | กดเบาๆ ไหล่อีกข้างปล่อยลง | Press lightly and let the other shoulder drop. |
| chest.mp3 | เปิดอก ประสานมือไว้หลังเอว แล้วยืดอกขึ้น | Chest opener. Clasp your hands behind your lower back and lift your chest. |
| chest-hold.mp3 | หายใจเข้าลึกๆ ให้อกขยาย | Breathe in deeply and open your chest. |
| cat.mp3 | โค้งหลังแบบแมว นั่งแล้วสลับโก่งหลังกับแอ่นหลังช้าๆ หกครั้ง | Seated cat-cow. Slowly alternate rounding and arching your back. Six times. |
| cat-hold.mp3 | หายใจเข้าตอนแอ่น หายใจออกตอนโก่ง | Breathe in as you arch, out as you round. |
| sideBend.mp3 | เอียงตัวด้านข้าง ยกแขนข้างหนึ่งขึ้น แล้วเอนตัวไปอีกฝั่ง | Side bend. Raise one arm and lean toward the other side. |
| sideBend-hold.mp3 | ยืดจากเอวขึ้นไปถึงปลายนิ้ว | Feel the stretch from your waist to your fingertips. |
| standExt.mp3 | ยืนแอ่นหลัง ลุกขึ้นยืน เท้าสะเอว แล้วแอ่นหลังเบาๆ ห้าครั้ง | Standing back bend. Stand up, hands on hips, and gently arch back. Five times. |
| standExt-hold.mp3 | แอ่นแค่พอสบาย ไม่ต้องลึก | Only as far as feels comfortable. |
| prayer.mp3 | พนมมือ ประกบมือตรงหน้าอก แล้วค่อยๆ ลดมือลงจนรู้สึกตึง | Prayer stretch. Press your palms together at your chest, then lower them until you feel a stretch. |
| prayer-hold.mp3 | ฝ่ามือแนบกันไว้ ข้อศอกกางออก | Keep your palms pressed and elbows wide. |
| wristRoll.mp3 | หมุนข้อมือ หมุนวนสิบวินาที แล้วสลับทิศ | Wrist circles. Circle your wrists for ten seconds, then switch direction. |
| wristRoll-hold.mp3 | สลับทิศทางได้เลย | Now switch direction. |
| thumb.mp3 | ยืดนิ้วโป้ง กำนิ้วโป้งไว้ในมือ แล้วเอียงข้อมือลงทางนิ้วก้อย | Thumb stretch. Tuck your thumb into your fist, then tilt your wrist down toward your little finger. |
| thumb-hold.mp3 | เอียงเบาๆ ถ้าเจ็บให้หยุด | Tilt gently, stop if it hurts. |
| figure4.mp3 | ยืดสะโพก นั่งไขว่ห้างแบบเลขสี่ หลังตรง แล้วโน้มตัวไปข้างหน้า | Figure-four hip stretch. Rest one ankle on the other knee, keep your back straight and lean forward. |
| figure4-hold.mp3 | หายใจออก แล้วโน้มลงอีกนิด | Breathe out and lean a little further. |
| tiptoe.mp3 | เขย่งปลายเท้า ยืนตรง เขย่งขึ้นลงช้าๆ สิบห้าครั้ง | Calf raises. Stand tall, rise onto your toes and lower slowly. Fifteen times. |
| tiptoe-hold.mp3 | จับโต๊ะไว้ได้ถ้าเสียการทรงตัว | Hold the desk if you need balance. |

Total: 15 generic + 40 pose clips = 55 clips per language.

## Photos (optional)

Put one photo per pose in `img/`, named after the pose: `img/tilt.jpg`, `img/tuck.jpg` … `img/tiptoe.jpg` (same 20 names as the table above). JPG, landscape around 1200×900, under 200 KB each. Photograph the **left** side for two-sided poses; the app mirrors it for the right side, so avoid text in the photo. A pose without a photo keeps the 3D figure.
