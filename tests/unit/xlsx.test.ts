import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { columnName, toXlsx } from "@/lib/xlsx";

describe("Excel dışa aktarma", () => {
  it("sütun adları Z'den sonra AA ile sürer", () => expect([0, 25, 26, 701, 702].map(columnName)).toEqual(["A", "Z", "AA", "ZZ", "AAA"]));

  it("metni kaçışlar, formülü metin olarak yazar, tutarları sayıya çevirir; öğrenci numarası metin kalır", () => {
    const files = unzipSync(toXlsx(["Ad", "Tutar"], [["=1+1", "1250.50"], ["A & <B>\u0001", 3], ["00123", null]], "Rapor: 2026/27"));
    const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]);
    expect(sheet).not.toContain("<f>");
    expect(sheet).toContain('<c r="A2" t="inlineStr"><is><t xml:space="preserve">=1+1</t></is></c><c r="B2" s="2"><v>1250.5</v></c>');
    expect(sheet).toContain("A &amp; &lt;B&gt;</t>");
    expect(sheet).toContain('<c r="B3"><v>3</v></c>');
    expect(sheet).toContain(">00123</t>");
    expect(sheet).not.toContain('r="B4"');
    expect(strFromU8(files["xl/workbook.xml"])).toContain('<sheet name="Rapor  2026 27"');
  });
});
