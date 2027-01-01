const normalizeMemoryText = value =>
  String(value ?? "")
    .toLocaleLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/ß/g, "ss")
    .replace(/[ıİ]/g, "i")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

const LATIN_SENSITIVE_PATTERNS = [
  // Health and medical information (English, Turkish, German, French,
  // Spanish, Italian and Portuguese, after accent normalization).
  /\b(diagnos(?:is|ed|tic|e|tique|tico|i)|teshis|hastalik|krankheit|maladie|enfermedad|malattia|doenca|tedavi|treatment|behandlung|traitement|tratamiento|trattamento|medication|medikament|medicament|medicamento|ilac|ameliyat|surgery|operation|operacion|chirurg|cancer|tumou?r|krebs|cancro|kanser|diyabet|diabetes|diabete|depression|depresyon|depresion|depressao|anxiety|anksiyete|anxiete|ansiedad|ansia|bipolar|hiv|pregnan(?:t|cy)|pregnancy|schwangerschaft|grossesse|embarazo|gravidanza|gravidez|hamilelik|gebelik)\b/,
  // Religion and belief.
  /\b(religion|religious|dinim|mezhebim|inancim|muslim|musliman|musulman|musulmanim|islam|islamic|christian|hristiyan|chretien|cristiano|cristao|jewish|judais|yahud|hindu|buddhist|budist|atheist|ateist|agnostic|agnostique)\b/,
  // Political affiliation, opinion or voting.
  /\b(political opinion|political view|political affiliation|politics|siyasi gorus\\w*|parti uyelig\\w*|oy verdim|oy verecegim|ideolojim|party membership|voted for|vote for|wahl|partei|opinion politique|parti politique|opinion politica|partido politico|opinione politica|partito politico|opiniao politica|partido politico)\b/,
  // Race, ethnicity and sexual life/orientation.
  /\b(ethnic origin|ethnicity|race|racial|etnik koken\\w*|irk\\w*|milliyet\\w*|cinsel yonelim\\w*|cinsel hayat\\w*|cinsel iliski\\w*|sexual orientation|sexual life|sex life|sexual intercourse|gay|lesbian|bisexual|transgender|queer|homosexual|orientation sexuelle|vie sexuelle|vida sexual|orientacion sexual|orientamento sessuale|orientacao sexual|homosexuel|bisexuel|lesbienne)\b/
];

const NON_LATIN_SENSITIVE_PATTERN =
  /(疾病|診断|診斷|治疗|治療|薬物|藥物|癌症|糖尿病|抑郁|憂鬱|焦虑|焦慮|怀孕|懷孕|宗教|穆斯林|基督徒|犹太|猶太|无神论|無神論|政治观点|政治觀點|政治立场|政治立場|政党|政黨|投票|种族|種族|民族|性取向|性生活|病気|診断|治療|薬|がん|癌|糖尿病|うつ|不安障害|妊娠|宗教|イスラム|キリスト教|ユダヤ|無神論|政治|政党|投票|人種|民族|性的指向|性行為|مرض|تشخيص|علاج|دواء|سرطان|سكري|اكتئاب|قلق|حمل|دين|مسلم|مسيحي|يهودي|ملحد|سياسة|حزب|تصويت|عرق|أصل عرقي|توجه جنسي|حياة جنسية)/u;

export function isSensitiveMemoryValue(value) {
  const raw = String(value ?? "");
  if (!raw.trim()) return false;

  const normalized = normalizeMemoryText(raw);
  return LATIN_SENSITIVE_PATTERNS.some(pattern => pattern.test(normalized)) ||
    NON_LATIN_SENSITIVE_PATTERN.test(raw);
}
