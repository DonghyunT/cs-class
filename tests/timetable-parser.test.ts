import { expect, test } from "@playwright/test";
import { createCipheriv, createHash, createHmac } from "node:crypto";
import { parseTimetableWeek } from "../src/lib/classroom/timetable";
import { decryptPayload, deobfuscate, extractPayload, readFieldCipher, readProtocol, readSchoolCodeDivisor, readTimetableFields } from "../src/lib/server/timetable-protocol";
import { timetableWeek } from "../scripts/timetable-fixture.mjs";

test.describe("시간표 파서 (v1 및 v2 프로토콜 규격)", () => {
  test("v1 형식: 11개 반 정보 교시 추출 · 변경 및 열람제한 · 잘못된 구조 거부", () => {
    const source = timetableWeek("2026-10-12", true);
    const parsed = parseTimetableWeek(source);
    expect(parsed.end).toBe("2026-10-17");
    expect(parsed.items).toHaveLength(11);
    expect(parsed.items.find((item) => item.classId === "2-1")).toMatchObject({
      date: "2026-10-14",
      period: 2,
      startsAt: "09:55",
      changed: true,
    });
    expect(new Set(parsed.items.map((item) => item.id)).size).toBe(11);
    expect(JSON.stringify(parsed)).not.toContain("fixture-teacher");

    source.열람제한일 = "2026-10-13";
    expect(parseTimetableWeek(source).items).toHaveLength(10);
    expect(() => parseTimetableWeek({ ...source, 자료147: [] })).toThrow();
    expect(() => parseTimetableWeek({ ...source, 시작일: "2026-02-30" })).toThrow();
    expect(() => parseTimetableWeek({ ...source, 학급수: [31, 9, 10, 11] })).toThrow();
    expect(() => parseTimetableWeek({ ...source, 열람제한일: "1899-12-30", 일과시간: ["1(25:60)", "2(09:55)"] })).toThrow();

    const missing = timetableWeek("2026-10-12");
    missing.자료492[25] = "수학";
    expect(() => parseTimetableWeek(missing)).toThrow();

    const empty = timetableWeek("2026-10-12");
    const grid = empty.자료147[2] as unknown as number[][][];
    for (let classroom = 1; classroom <= 11; classroom++) grid[classroom][1][1] = 0;
    expect(parseTimetableWeek(empty).items).toEqual([]);

    const legacy: Record<string, unknown> = timetableWeek("2026-10-12");
    legacy.변경알림 = 0;
    legacy.자료481 = structuredClone(legacy.자료147);
    (legacy.자료147 as (string | number)[][][][])[2][1][1][1] = "25001";
    expect(parseTimetableWeek(legacy).items[0].changed).toBe(false);
    (legacy.자료481 as (string | number)[][][][])[2][1][1][1] = 0;
    expect(parseTimetableWeek(legacy).items[0].changed).toBe(true);
  });

  test("v2 형식: 화면 코드가 알려 준 항목 이름으로 과목·변경 감지", () => {
    const fields = { subjects: "자료185", current: "자료169", original: "자료186" };
    const buildGrade = (withChanged: boolean) => {
      const grade: unknown[] = [0];
      for (let c = 1; c <= 11; c++) {
        const days: (number | string)[][] = [[]];
        for (let d = 1; d <= 6; d++) days.push([8, ...Array(8).fill(0)]);
        if (withChanged && c === 1) {
          days[3][2] = ">25059";
        } else {
          days[1][1] = 25059;
        }
        grade.push(days);
      }
      return grade;
    };

    const v2Source = {
      시작일: "2026-10-12",
      자료150: "2026-10-12 13:00:00",
      학년도: 2026,
      학급수: [31, 9, 11, 11],
      가상학급수: [0, 0, 0, 0],
      자료185: (() => {
        const s = Array(26).fill("");
        s[0] = 0;
        s[25] = "정보";
        return s;
      })(),
      자료169: [0, [], buildGrade(true), []],
      자료186: [0, [], buildGrade(false), []],
      일과시간: ["1(09:00)", "2(09:55)", "3(10:50)", "4(11:45)", "5(13:30)", "6(14:25)", "7(15:20)", "8(16:15)"],
      열람제한일: "1899-12-30",
      변경알림: 1,
      분리: 1000,
      일자자료: [[1, "26-10-12 ~ 26-10-17"], [2, "26-10-19 ~ 26-10-24"]] as [number, string][],
    };

    const parsed = parseTimetableWeek(v2Source, fields);
    expect(parsed.end).toBe("2026-10-17");
    expect(parsed.updatedAt).toBe("2026-10-12 13:00:00");
    expect(parsed.items).toHaveLength(11);
    expect(parsed.items.find((item) => item.classId === "2-1")).toMatchObject({
      date: "2026-10-14",
      period: 2,
      startsAt: "09:55",
      changed: true,
    });
    expect(parsed.items.find((item) => item.classId === "2-2")).toMatchObject({
      date: "2026-10-12",
      period: 1,
      startsAt: "09:00",
      changed: false,
    });

    // 구조적 거부 검증
    expect(() => parseTimetableWeek(v2Source)).toThrow();
    expect(() => parseTimetableWeek({ ...v2Source, 자료169: [] }, fields)).toThrow();
    expect(() => parseTimetableWeek({ ...v2Source, 자료150: undefined }, fields)).toThrow();
    expect(() => parseTimetableWeek({ ...v2Source, 변경알림: 0, 자료186: undefined }, fields)).toThrow();

    const missing = structuredClone(v2Source);
    (missing.자료185 as (string | number)[])[25] = "수학";
    expect(() => parseTimetableWeek(missing, fields)).toThrow();
  });

  test("v2 화면 코드: 난독화 해제와 항목 이름 읽기", () => {
    const key = 83;
    const hidden = "원자료=Q자료(자료.자료186[학년][반][요일][교시]);일일자료=Q자료(자료.자료169[학년]);var ma=자료분석(일일자료,원자료,자료.변경알림);"
      + "function 자료분석(일일자료,원자료,변경알림) {if(String(일일자료).startsWith(\">\")) {}}";
    const encoded = [...hidden].map((char, i) => (char.charCodeAt(0) ^ ((key + i * 13) & 255)).toString(16).padStart(4, "0")).join("");
    const source = `/* hour-obfuscated-v2 */(function(a,k){})([[0,"${encoded}"],[1,"과목명=Q과목명(자료.자료185[sb]);"]],${key});`;
    const payload = extractPayload(source, "/* hour-obfuscated-v2 */");
    expect(payload?.key).toBe(key);
    const client = deobfuscate(payload!.array, payload!.key);
    expect(client).toBe(`${hidden}과목명=Q과목명(자료.자료185[sb]);`);
    expect(readTimetableFields(client)).toEqual({ subjects: "자료185", original: "자료186", current: "자료169" });
    expect(readTimetableFields("원자료=0;")).toBeNull();
    expect(extractPayload("표시 없음", "/* hour-obfuscated-v2 */")).toBeNull();
  });

  test("값마다 한 겹 더 숨긴 형식: 화면 코드의 키로 시작일·과목·주 목록·갱신 시각을 연다", () => {
    const key = [43, 53, 90, 113];
    const hide = (bytes: Buffer) => Buffer.from(bytes.map((byte, i) => byte ^ key[i % key.length])).toString("base64");
    const ascii = (text: string) => hide(Buffer.from(text, "latin1"));
    const ajax = `function QnmsbChange(암호문) { var 키=String.fromCharCode(${key.join(",")}); var 값=atob(암호문); return 값; }`;
    const client = "var 시작일=new Date(QnmsbChange(자료.자료185));p+=\"<td class='교시'>\"+자료.자료199[교시-1];"
      + "일자설정하기(H시간표.자료180,r2);원자료=Q자료(자료.자료103[학년]);일일자료=Q자료(자료.자료189[학년]);var ma=자료분석(일일자료,원자료,자료.변경알림);과목명=Q과목명(자료.자료190[sb]);"
      + "var r=Math.floor(학교명단[i][0]/6347)+2;function 자료분석(일일자료,원자료,변경알림) {if(String(일일자료).startsWith(\">\")) {}}";
    const decode = readFieldCipher(ajax)!;
    const fields = readTimetableFields(client)!;
    expect(fields).toEqual({ subjects: "자료190", original: "자료103", current: "자료189", start: "자료185", times: "자료199", weeks: "자료180" });
    expect(readSchoolCodeDivisor(client)).toBe(6347);
    expect(readFieldCipher("function HChange(data) {}")).toBeNull();
    expect(readSchoolCodeDivisor("var r=2;")).toBeNull();
    expect(decode(ascii("74022"))).toBe("74022");
    expect(() => decode("평문")).toThrow();

    const grade: unknown[] = [0];
    for (let c = 1; c <= 11; c++) grade.push([[], [8, 25059, ...Array(7).fill(0)], ...Array(5).fill([8, ...Array(8).fill(0)])]);
    const subjects: (string | number)[] = [0, ...Array(24).fill(""), hide(Buffer.from([0xc1, 0xa4, 0xba, 0xb8]))]; // "정보" in EUC-KR
    const source = {
      자료185: ascii("2026-11-09"), 자료135: ascii("2026-11-13 16:17:02"), 학년도: 2026, 학급수: [31, 9, 11, 11], 가상학급수: [0, 0, 0, 0],
      자료190: subjects, 자료189: [0, [], grade, []], 자료103: [0, [], grade, []], 자료105: [0, ascii("fixture-teacher")],
      자료199: ["1(09:00)", "2(09:55)"], 열람제한일: "1899-12-30", 변경알림: 1, 분리: 1000,
      자료180: [[1, ascii("26-11-09 ~ 26-11-14")], [2, ascii("26-11-16 ~ 26-11-21")]],
    };
    const parsed = parseTimetableWeek(source, fields, decode);
    expect(parsed).toMatchObject({ start: "2026-11-09", end: "2026-11-14", updatedAt: "2026-11-13 16:17:02" });
    expect(parsed.weeks).toEqual([[1, "26-11-09 ~ 26-11-14"], [2, "26-11-16 ~ 26-11-21"]]);
    expect(parsed.items).toHaveLength(11);
    expect(parsed.items[0]).toMatchObject({ classId: "2-1", date: "2026-11-09", period: 1, startsAt: "09:00", changed: false });
    expect(JSON.stringify(parsed)).not.toContain("fixture-teacher");
    // Without the key the hidden values are not dates or subjects, so nothing is guessed.
    expect(() => parseTimetableWeek(source, fields)).toThrow();
    expect(() => parseTimetableWeek({ ...source, 자료185: "2026-11-09" }, fields, decode)).toThrow();
  });

  test("v2 응답: 복호화·변조 거부", () => {
    const aesKey = Buffer.alloc(32, 7);
    const iv = Buffer.alloc(16, 9);
    const cipher = createCipheriv("aes-256-cbc", aesKey, iv);
    const body = Buffer.concat([cipher.update('{"학교검색":[]}', "utf8"), cipher.final()]).toString("base64");
    const head = `enc5:${iv.toString("base64")}:${body}`;
    const tag = createHmac("sha256", createHash("sha256").update(aesKey).digest()).update(head).digest("base64");
    expect(decryptPayload(`${head}:${tag}\0\0`, aesKey)).toBe('{"학교검색":[]}');
    expect(() => decryptPayload(`${head}:${tag}x`, aesKey)).toThrow("TIMETABLE_AUTH");
    expect(() => decryptPayload(`${head}:${tag}`)).toThrow("TIMETABLE_CRYPTO");
    expect(decryptPayload('{"평문":1}\0')).toBe('{"평문":1}');
  });

  // Mirrors the page of 2026-12: POST bodies, a numeric cipher label, and functions, variables and fields renamed at random.
  const renamedPage = (edit: (part: Record<"requests" | "crypto" | "client" | "startup", string>) => void = () => {}) => {
    const hide = (marker: string, text: string, key: number) => {
      const hex = [...text].map((char, i) => (char.charCodeAt(0) ^ ((key + i * 13) & 255)).toString(16).padStart(4, "0")).join("");
      return `${marker}(function(a,k){})([[0,"${hex}"]],${key});`;
    };
    const part = {
      // yZx, the unused cipher-like function and the long hex run are decoys a loose or slow pattern would trip over.
      requests: "var Q안내중 = false,Zx='POST',yZx='GET';function aB1(sc, success) {var q1='31415l'+encodeURIComponent(sc);    return $.ajax({        url:'./271828', method:Zx, contentType:'text/plain; charset=UTF-8',"
        + "        data:encodeURIComponent(btoa(q1+'_4242')),        headers:{'X-Hour-Token':window.__HourRequestToken || ''},        dataType:'text', success:success    });}"
        + "function cD2(sc, sc2, da1, r, success) {    var q1=sc+sc2,q2=q1+'_'+da1;    return $.ajax({        url:'./314159', method:Zx, contentType:'text/plain; charset=UTF-8',"
        + "        data:btoa(q2+'_'+r+'_4343'),        headers:{'X-Hour-Token':window.__HourRequestToken || ''},        dataType:'text', success:success    });}",
      crypto: "function zZ9(data) {        if(data) { return String.fromCharCode(1,2,3); }        return atob(data);    }    function eF3(data) {        if(data==undefined || data==='') return '';        var a1=String.fromCharCode(43,53,90,113);        var a2=atob(data);        var a3=new Uint8Array(a2.length);"
        + "        for(var a4=0;a4<a3.length;a4++) {            a3[a4]=a2.charCodeAt(a4)^a1.charCodeAt(a4%a1.length);        }        return new TextDecoder('euc-kr',{fatal:true}).decode(a3);    }"
        + "function gH4(data) {        if(data.indexOf('enc1:') !== 0 && data.indexOf('4242:') !== 0) return data;        var parts=data.split(':');        var useBase64=(parts[0]==='4242');"
        + "        var key=CryptoJS.enc.Hex.parse((function(a){return a[2]+a[1]+a[3]+a[0];})(['aaaaaaaaaaaaaaaa','bbbbbbbbbbbbbbbb','cccccccccccccccc','dddddddddddddddd']));    }",
      client: "function iJ5(m){if(m==undefined) { return 0; } else { return m; }}function yo(){if(k==(m.length)) {k=1;}}var pad='" + "EC00E500".repeat(5000) + "';"
        + "function oP8(mN7,kL6,변경알림) {var th=0;if(변경알림==1) {if(String(mN7).startsWith(\">\")) {th=1;}}return th;}"
        + "function 학급시간표(자료,학년,반){var 시작일=new Date(eF3(자료.MNO333));var 제한일=new Date(자료.열람제한일);for(var 교시=1;교시<=8;교시++) {p+=\"<tr><td class='교시'>\"+자료.PQR444[교시-1]+\"</td>\";"
        + "kL6=iJ5(자료.ABC111[학년][반][요일][교시]);mN7=iJ5(자료.DEF222[학년][반][요일][교시]);var ma=oP8(mN7,kL6,자료.변경알림);성명=qR8(자료.STU777[th]);과목명=qR9(자료.GHI555[sb]);}}"
        + "function 학년시간표(자료,학년,요일){kL6=iJ5(자료.ABC111[학년][반][요일][교시]); mN7=iJ5(자료.DEF222[학년][반][요일][교시]);var ma=oP8(mN7,kL6,자료.변경알림);}"
        + "$('#nal').empty().append(일자설정하기(sT0.JKL666,r2));"
        + "function 학교명단_출력하기(data){var k=1877;var r=Math.floor(data[i][0]/k)+2;}"
        + "function sc_disp(sc){var k=1877;var r=Math.floor(uV1.학교검색[i][0]/k)+2;wX2('60606_',sc,1,'0');}",
      startup: "if(storage.sc=='' || storage.scnm == '') { sc_search(); }else {wX2('60606_',storage.sc,1,'1');}",
    };
    edit(part);
    const ajax = "/* hour-ajax-obfuscated-v1 */", outer = "/* hour-obfuscated-v2 */";
    return `<script>window.__HourRequestToken = 'fixture-token';</script>${hide(outer, hide(ajax, part.requests, 21) + hide(ajax, part.crypto, 34) + part.client, 83)}${hide(outer, part.startup, 55)}`;
  };

  test("이름이 무작위로 바뀐 형식: 요청 본문·암호 표시·항목을 쓰임새로 읽는다", () => {
    const protocol = readProtocol(renamedPage())!;
    expect(protocol).not.toBeNull();
    const plain = (body: string) => Buffer.from(decodeURIComponent(body), "base64").toString();
    const school = protocol.school("금옥"), week = protocol.week("74022", 2);
    expect(school.path).toBe("/271828");
    expect(plain(school.body)).toBe(`31415l${encodeURIComponent("금옥")}_4242`);
    expect(school.body).toBe(encodeURIComponent(Buffer.from(`31415l${encodeURIComponent("금옥")}_4242`).toString("base64")));
    expect(week).toEqual({ path: "/314159", body: Buffer.from("60606_74022_0_2_4343").toString("base64") });
    expect(protocol.token).toBe("fixture-token");
    expect(protocol.label).toBe("4242");
    expect(protocol.aesKey.toString("hex")).toBe("c".repeat(16) + "b".repeat(16) + "d".repeat(16) + "a".repeat(16));
    expect(protocol.fields).toEqual({ subjects: "GHI555", original: "ABC111", current: "DEF222", start: "MNO333", times: "PQR444", weeks: "JKL666" });
    expect(protocol.codeDivisor).toBe(1877);

    // Quote style and spacing are not part of what the page says.
    const reformatted = readProtocol(renamedPage((part) => {
      part.requests = part.requests.replaceAll("'", '"');
      part.crypto = part.crypto.replace("(parts[0]==='4242')", '(parts[0] == "4242")').replace("a[2]+a[1]+a[3]+a[0]", "a[2] + a[1] + a[3] + a[0]");
      part.client = part.client.replaceAll("var k=1877;var r=", "var k = 1877 ; var r = ");
    }))!;
    expect(reformatted.school("금옥")).toEqual(school);
    expect(reformatted.week("74022", 2)).toEqual(week);
    expect([reformatted.label, reformatted.codeDivisor, reformatted.aesKey.equals(protocol.aesKey)]).toEqual(["4242", 1877, true]);

    // The response carries the page's own label, and the week's values sit behind the page's own key.
    const iv = Buffer.alloc(16, 9);
    const cipher = createCipheriv("aes-256-cbc", protocol.aesKey, iv);
    const head = `4242:${iv.toString("base64")}:${Buffer.concat([cipher.update('{"학교검색":[]}', "utf8"), cipher.final()]).toString("base64")}`;
    const tag = createHmac("sha256", createHash("sha256").update(protocol.aesKey).digest()).update(head).digest("base64");
    expect(decryptPayload(`${head}:${tag}`, protocol.aesKey, protocol.label)).toBe('{"학교검색":[]}');
    expect(() => decryptPayload(`${head}:${tag}x`, protocol.aesKey, protocol.label)).toThrow("TIMETABLE_AUTH");
    expect(() => decryptPayload(`${head}:${tag}`, undefined, protocol.label)).toThrow("TIMETABLE_CRYPTO");

    const key = [43, 53, 90, 113];
    const hideValue = (bytes: Buffer) => Buffer.from(bytes.map((byte, i) => byte ^ key[i % key.length])).toString("base64");
    const ascii = (text: string) => hideValue(Buffer.from(text, "latin1"));
    expect(protocol.decode(ascii("74022"))).toBe("74022");
    const grade = (cell: number | string) => {
      const classes: unknown[] = [0];
      for (let c = 1; c <= 11; c++) classes.push([[], [8, c === 1 ? cell : 25059, ...Array(7).fill(0)], ...Array(5).fill([8, ...Array(8).fill(0)])]);
      return classes;
    };
    const source = {
      MNO333: ascii("2026-11-30"), VWX888: ascii("2026-12-03 14:27:24"), 학년도: 2026, 학급수: [31, 9, 11, 11], 가상학급수: [0, 0, 0, 0],
      GHI555: [0, ...Array(24).fill(""), hideValue(Buffer.from([0xc1, 0xa4, 0xba, 0xb8]))], // "정보" in EUC-KR
      DEF222: [0, [], grade(">25059"), []], ABC111: [0, [], grade(25059), []], STU777: [0, ascii("fixture-teacher")],
      PQR444: ["1(09:00)", "2(09:55)"], 열람제한일: "1899-12-30", 변경알림: 1, 분리: 1000, 버젼: "fixture", 학교명: "fixture",
      JKL666: [[1, ascii("26-11-30 ~ 26-12-05")], [2, ascii("26-12-07 ~ 26-12-12")]],
    };
    const parsed = parseTimetableWeek(source, protocol.fields, protocol.decode);
    expect(parsed).toMatchObject({ start: "2026-11-30", end: "2026-12-05", updatedAt: "2026-12-03 14:27:24" });
    expect(parsed.items).toHaveLength(11);
    expect(parsed.items[0]).toMatchObject({ classId: "2-1", date: "2026-11-30", period: 1, startsAt: "09:00", changed: true });
    expect(parsed.items[1]).toMatchObject({ classId: "2-2", changed: false });
    expect(JSON.stringify(parsed)).not.toContain("fixture-teacher");
    // Two revision times leave nothing to choose between.
    expect(() => parseTimetableWeek({ ...source, YZA999: ascii("2026-12-03 14:27:25") }, protocol.fields, protocol.decode)).toThrow("TIMETABLE_STRUCTURE");
  });

  test("이름이 무작위로 바뀐 형식: 읽을 수 없거나 서로 다른 값이면 추측하지 않는다", () => {
    const broken = (edit: Parameters<typeof renamedPage>[0]) => readProtocol(renamedPage(edit));
    expect(readProtocol("표시 없음")).toBeNull();
    // A request the code does not know how to send.
    expect(broken((part) => { part.requests = part.requests.replace("Zx='POST'", "Zx='GET'"); })).toBeNull();
    expect(broken((part) => { part.requests = part.requests.replace("url:'./314159', method:Zx", "url:'./314159', method:'GET'"); })).toBeNull();
    expect(broken((part) => { part.requests = part.requests.replace("data:btoa(q2+'_'+r+'_4343')", "data:btoa(q2+'_4343')"); })).toBeNull();
    expect(broken((part) => { part.requests = part.requests.replace("'31415l'", "'31415'"); })).toBeNull();
    // Values stated twice must agree.
    expect(broken((part) => { part.client = part.client.replace("var k=1877;var r=Math.floor(uV1", "var k=1878;var r=Math.floor(uV1"); })).toBeNull();
    expect(broken((part) => { part.client = part.client.replace("var k=1877;var r=Math.floor(uV1", "var r=Math.floor(uV1"); })).toBeNull();
    expect(broken((part) => { part.startup = part.startup.replace("60606_", "60607_"); })).toBeNull();
    expect(broken((part) => { part.client = part.client.replace("mN7=iJ5(자료.DEF222[학년][반][요일][교시]);var ma", "mN7=iJ5(자료.DEF223[학년][반][요일][교시]);var ma"); })).toBeNull();
    expect(broken((part) => { part.client = part.client.replace("oP8(mN7,kL6,자료.변경알림);성명", "oP8(kL6,mN7,자료.변경알림);성명"); })).toBeNull();
    // Today's grid is the one tested for ">", wherever it sits among the arguments; without that test it is unknown.
    expect(broken((part) => { part.client = part.client.replaceAll("oP8(mN7,kL6,", "oP8(kL6,mN7,"); })?.fields).toMatchObject({ current: "DEF222", original: "ABC111" });
    expect(broken((part) => { part.client = part.client.replace("String(mN7).startsWith", "String(mN7).endsWith"); })).toBeNull();
    // Missing pieces.
    expect(broken((part) => { part.crypto = part.crypto.replace("var a2=atob(data);", ""); })).toBeNull();
    expect(broken((part) => { part.crypto = part.crypto.replace("'aaaaaaaaaaaaaaaa'", "'aaaaaaaaaaaaaa'"); })).toBeNull();
    expect(broken((part) => { part.crypto = part.crypto.replace("(parts[0]==='4242')", "(true)"); })).toBeNull();
    expect(broken((part) => { part.client = part.client.replace("과목명=qR9(자료.GHI555[sb]);", ""); })).toBeNull();
  });
});
