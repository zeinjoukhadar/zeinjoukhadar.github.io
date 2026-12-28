/* The WhatsApp message that carries a trainee's review. review/ writes it; Zein copies it into the dashboard,
   which reads it back. Both sides use this file, so the message is always understood. */
window.ZJ_REVIEW = (() => {
  const mark = (t) => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
  const cut = (v, n) => String(v ?? "").trim().slice(0, n);
  const make = (r) => `رأي متدرب\nالاسم: ${r.name}\nالتدريب: ${r.training}\nالتقييم: ${"★".repeat(r.rating)} (${r.rating}/5)\nالرأي: ${r.text}\nالموافقة على النشر: ${r.agreed ? "نعم" : "لا"}`;

  /* every review found in the pasted text: one message, or several copied together */
  function read(t) {
    const text = String(t).replace(/\r\n?/g, "\n").replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "");      // marks WhatsApp adds around names and numbers
    return text.split(/رأي متدرب[^\S\n]*\n(?=\s*الاسم:)/).map((b) => {
      const m = b.match(/^[^\S\n]*الاسم:[^\S\n]*(.+)\n\s*التدريب:[^\S\n]*(.*)\n\s*التقييم:[^\n]*?([1-5])\s*\/\s*5[^\n]*\n\s*الرأي:\s*([\s\S]+)$/m); if (!m) return null;
      const end = [...m[4].matchAll(/\n\s*الموافقة على النشر:\s*(نعم|لا)/g)].pop();
      const r = { name: cut(m[1], 60), training: cut(m[2], 120), rating: +m[3], text: cut(end ? m[4].slice(0, end.index) : m[4], 700), agreed: !!end && end[1] === "نعم" };
      if (!r.name || !r.text) return null;
      r.id = "r" + mark(r.name + "\n" + r.text); return r;
    }).filter(Boolean);
  }

  /* ---------- is it understandable? ----------
     Repeated letters, numbers alone or random typing are not a review. A real sentence, however short, holds some everyday
     words, so the text must contain a few of them. check() answers "", "name" or "text": the field that needs rewriting. */
  const plain = (t) => String(t ?? "").toLowerCase().normalize("NFKC").replace(/[\u064b-\u065f\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي").replace(/ء/g, "").replace(/(\p{L})\1+/gu, "$1");      // «رااائع» and «رائع» are the same word
  const list = (t) => plain(t).split(/\s+/).filter(Boolean);
  const STEMS = list(`تدريب مدرب متدرب دوره دورات ورشه كورس جلسه جلسات استشار محاضر برنامج تجربه مفيد استفد استفاد فايده فوايد ممتاز رائع رايع جميل حلو حلوه كويس منيح جيد افضل احسن اروع اجمل مميز متميز عظيم مبدع ابداع خراف
    شكر مشكور يعطيك العافيه موفق توفيق بالتوفيق سلمت تسلم ايدي الله انصح نصيح اوصي مدربه معلم استاذ انسه زين جوخه شرح اسلوب طريقه طريقته معلوم فكره افكار امثله مثال تمرين تمارين انشطه نشاط تطبيق عملي نظري واضح وضوح وضح سهل بسيط مبسط سلس صعب
    تعلم تعلمت علمت علمن فهم فهمت عرفت معرف ساعد مساعد دعم متابع اهتمام مهتم تفاعل نقاش اسيله سوال جواب اجاب خبره خبرات مهاره مهارات محتوي ماده مواد منظم تنظيم ترتيب مرتب وقت ساعات ساعه يوم ايام قصير طويل بدايه نهايه بدات اول اخر
    عمل العمل شغل مشروع مشاريع عميل عملا زبون زباين سوق وظيف مقابله مقابلات سيره ذاتيه منصه منصات مستقل خمسات تسعير سعر اسعار تفاوض عرض عروض معرض اعمال تسويق براند شخصي ذكا اصطناعي القا جمهور ثقه بنفس نفسي تطوير طور تطور تحسن حسن مستوي هدف اهداف خطه خطوه خطوات نتيجه نتايج نجاح ناجح فرق غير تغير
    حضر حضرت حضور شارك مشارك اشتراك التحق كنت كان كانت صار صرت قدر قدرت استطع بصراحه حقيقه فعلا تماما كثير كتير كبير صغير قليل اكثر اقل دايما سعيد مبسوط استمتع متعه ممتع ممل رضا راضي ينقص نقص ملاحظ اقتراح اتمني تمنيت ارجو احتاج بحاجه يحتاج جديد قديم مهم مناسب راقي احتراف مهني لطيف محترم صبور تعامل راي تقييم توقع مجال شخص ناس اصدقا زملا مجموع فريق شركه موسسه جامعه لغه كلام كلمه تحفيز حماس ملهم الهام رهبه خوف حياه عنجد يسلمو روعه بجن
    تحيه تحيات الف مليون قصر ابواب باب فتحت فتح ادا مبهر ابهر سرر سررت سعد لقا استثمار استحق يستحق تستحق بستاهل عقل قلب روح صوت ضعيف قوي قوه نقله نوعيه نسبه ابدع كفيت وفيت كافي وافي نظر رويه حب حبيت بحب محبه شغف طاقه ايجاب سلبي
    انبسط يتمني كرر مده نور درب عسل سكر ريت لو متل زي هيك فعال كفاه مثمر مجدي هايل خيال فظيع خارق بارع شاطر اشطر ذكي متقن اتقان تالق متالق تحفه ولا اروع
    ندم خساره ضيع اضاف اضافه قيمه قيم ثمين اغني غني غزير مليي تفاصيل دقيق دقه سرعه سريع بطي هادي هدو جو اجوا بييه مكان قاعه حضوري اونلاين انترنت رابط ملف ملفات تسجيل فيديو كتاب كتابه قراه لغه عربي انكليزي انجليزي
    حصلت حصول وصلت وصول بديت ابدا بلش خلص انتهي اكمل كمل تابع واصل استمر رجع عاد دخل خرج طلع راح جا اجا شاف شفت رايت سمع سمعت حكي حكت قال قالت سال اعطي عطت تعطي اخذ اخد وجد لقيت حاسس حسيت شعر شعرت احساس فكر افكر ظن اعتقد اقتنع قناع ارشاد توجيه وجه وجهتي قرار قرر اختيار اختار خيار مشكل حل حلول حلت تحد صعوب خجل تردد توتر قلق ارتباك تخلص تجاوز كسر حاجز
    دراسه درس دروس تعليم تلميذ طالب طلاب صديق رفيق بنت شاب صبيه اهل بيت بلد سوري مدينه حلب دمشق عالم ناس احد واحد اثنين ثلاث اربع خمس مره مرات اسبوع شهر سنه عام صباح مسا اليوم بكرا امس الان حاليا قريب بعيد سابق لاحق
    مال ربح دخل ارباح راتب مصار دفع مجاني غالي رخيص كلف تكلفه مبلغ انجز انجاز نفذ تنفيذ بني بنا ابني صمم تصميم برمج ترجم كتب حساب بروفايل بورتفوليو لينكد اعلان حمله محفظ خدمه خدمات خدمتي ادار مساعده تواصل حوار الاقناع اقناع القاء ارتجال خطاب عفوي بساطه تلقاي طبيعي حقيقي صادق صدق امين امانه اخلاق ادب مودب ذوق انيق شيق مشوق جذاب متعاون مرن مرونه التزام ملتزم انضباط
    دمت دمتي بارك جزاك خير يوفق وفقك نجح ان شا اله ماشا الحمد حفظ يسعد يخلي تعب جهد جهود اجتهد مجتهد تقدير احترام فخور فخر شرف تشرف ممنون امتنان عرفان ود مودي لازم ضروري يجب ممكن مستحيل اكيد طبعا تقريبا خصوص عموما اساس مبدا مفهوم مصطلح تركيز ركز ينسي تنسي نسي ذكر ذكري تذكر توقعت خايف خفت ندمان متاكد مناسبه فرصه فرص مرحله رحله طريق مسار حلم احلام امل طموح`);
  const SMALL = new Set(list("في من على الى عن مع هذا هذه هاد هي هو انا نحن انت كل شي شيء جدا كما لكن بس لان الذي التي اللي يلي ما لا لم لن قد هل ثم او ان انه انها بعد قبل عند عندي لي لك له لها بها به فيها فيه منها منه عليها عليه معها معك بين حتى اذا كيف ايضا كمان وان غير دون خلال حول ليس كانت بشكل هيك هلق"));
  const LATIN = new Set(list(`the a an and or but it is was were are be to of in on for with my me i we you she he her his they this that these very really so much many more most not no all from at as have has had can could would will about after before
    training trainer trainers course courses workshop session sessions coach consulting content material good great best better excellent amazing awesome nice perfect wonderful useful helpful helped help clear easy simple practical examples example exercises interactive fun recommend recommended thank thanks learn learned learnt learning teach teacher teaching explain explained explanation explains style skills skill information knowledge experience work working job freelance freelancing freelancer client clients pricing price portfolio time hours days zein understand understood improve improved confidence confident professional organized support questions answers everything highly loved love like liked enjoyed bad boring short long needs need new first
    every minute anyone everyone starting start started changed change price worth money value person people team company job jobs interview cv way made make makes gave give got get feel felt think thought new life career skills patient kind friendly energy topic topics class instructor questions question answer lot thing things
    merci formation tres bien bonne excellente ktir kteer helo helwe shukran mumtaz`));
  const wordsOf = (t) => plain(t).match(/\p{L}+/gu) || [];
  const mashed = (w) => /(.{2,4})\1{2,}/u.test(w) || (/^[a-z]+$/.test(w) && w.length > 4 && !/[aeiouy]/.test(w)) || /[bcdfghjklmnpqrstvwxz]{6,}/.test(w) || w.length > 22;
  function worth(w) {      // 1: an everyday word, 0.5: a small one, 0: unknown
    if (w.length < 2) return 0; if (LATIN.has(w)) return 1; if (SMALL.has(w)) return .5;
    const cores = [w, w.replace(/^[وف]/, ""), w.replace(/^[وف]?(ال|لل|بال|كال|[بلك])/, "")];
    if (cores.some((c) => SMALL.has(c))) return .5;
    return STEMS.some((s) => (s.length > 3 ? w.includes(s) : cores.some((c) => c.startsWith(s) && c.length <= s.length + 3))) ? 1 : 0;
  }
  function check(name, text) {
    const n = wordsOf(name); if (n.join("").length < 2 || /\p{N}/u.test(name) || n.some(mashed)) return "name";
    const w = wordsOf(text), letters = (String(text).match(/\p{L}/gu) || []).length, digits = (String(text).match(/\p{N}/gu) || []).length;
    if (new Set(w).size < 2 || digits > letters / 2) return "text";
    if (w.length >= 8 && new Set(w).size < w.length / 4) return "text";      // the same words over and over
    if (w.filter(mashed).length > w.length / 5) return "text";
    const sum = w.reduce((x, y) => x + worth(y), 0);
    return sum >= 1 && sum >= w.length * .2 ? "" : "text";
  }
  return { make, read, check };
})();
