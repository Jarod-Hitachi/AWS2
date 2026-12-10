/**
 * @module js/bmx0Workbook
 */
/* global globalThis */
import {FIELD_DEFINITIONS, TECH_START, INPUT_START, MODEL_INDEX, enabled} from 'js/bmx0CostingFields';

import JSZip from 'jszip';
import forge from 'node-forge';
import {HEADERS, EXCLUSIVE, CARRIED} from 'js/bmx0ExportCore';
/** Basic worksheet password; one verifier iteration as requested. */
export async function createProtection() {
    const saltBytes = new Uint8Array(16);
    if (!globalThis.crypto || !globalThis.crypto.getRandomValues) { throw new Error('Secure random generation is required for protected Excel export.'); }
    globalThis.crypto.getRandomValues(saltBytes);
    const binary = bytes => Array.from(bytes, value => String.fromCharCode(value)).join('');
    const password = 'BOM123';
    const unicode = Array.from(password, c => c + '\x00').join('');
    const salt = binary(saltBytes), spinCount = 1;
    const hash = value => { const digest = forge.md.sha512.create(); digest.update(value, 'raw'); return digest.digest().getBytes(); };
    let verifier = hash(salt + unicode);
    for (let i = 0; i < spinCount; ++i) {
        verifier = hash(verifier + String.fromCharCode(i & 255, (i >>> 8) & 255, (i >>> 16) & 255, (i >>> 24) & 255));
        // Yield between dependent verifier iterations without changing their order.
        // eslint-disable-next-line no-await-in-loop
        if (i > 0 && i % 2000 === 0) { await new Promise(resolve => setTimeout(resolve, 0)); }
    }
    return {algorithmName: 'SHA-512', hashValue: forge.util.encode64(verifier), saltValue: forge.util.encode64(salt), spinCount};
}
// XML 1.0 permits tab, line feed and carriage return among the C0 controls.
const xml = value => Array.from(String(value === undefined || value === null ? '' : value))
    .filter(character => {
        const code = character.charCodeAt(0);
        return code >= 32 || code === 9 || code === 10 || code === 13;
    }).join('')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
function column(index) {
    let name = '';
    for (let i = index + 1; i > 0; i = Math.floor((i - 1) / 26)) { name = String.fromCharCode(65 + (i - 1) % 26) + name; }
    return name;
}
import {TEMPLATE_ORDER, TEMPLATE_VISIBLE, TEMPLATE_LABEL_HEADERS, templateDisplay, projectSettings} from 'js/bmx0WorkbookTemplate';
function editable(row,canonical) {
    const get=name=>row[HEADERS.indexOf(name)]||'';
    const relation=get('_RelationInternalName');
    const carried=relation===CARRIED, selected=relation===EXCLUSIVE||carried;
    const type=carried?CARRIED+' [Carried Over]':EXCLUSIVE+' [Exclusive part]';
    const flags=get('_CostingValidation');
    return selected&&flags==='OK'&&row[5]===type&&!get('_Validation').startsWith('REVIEW_')&&get(carried?'_CarriedOverFormUID':'_ExclusiveFormUID')&&
        !flags.includes('SHARED_FORM_ACROSS_REVISIONS')&&!flags.includes('MULTIPLE_FORMS:'+relation)&&!flags.includes('MISSING_FIELDS:'+relation)&&
        canonical>=6&&canonical<TECH_START&&enabled(FIELD_DEFINITIONS[canonical-6],carried);
}
function worksheet(rows,bom,protection,lovs={},options={}) {
    const count=1, data=rows.slice(1), order=bom?TEMPLATE_ORDER:rows[0].map((_,i)=>i);
    const display=bom?[TEMPLATE_LABEL_HEADERS,...data.map(row=>order.map(i=>templateDisplay(row[i],i)))]:rows;
    const last=column(display[0].length-1)+display.length;
    const content=display.map((row,r)=>'<row r="'+(r+1)+'"'+(r<count?' ht="'+(bom?(r===0?22:60):36)+'" customHeight="1"':'')+'>'+row.map((value,c)=>{
        const canonical=bom?order[c]:-1, source=r>=count?data[r-count]:null;
        const field=bom&&canonical>=6&&canonical<TECH_START?FIELD_DEFINITIONS[canonical-6]:null;
        const numeric=r>=count&&(field?.kind==='double'||options.numericColumns?.includes(c));
        let style=0;
        if(r<count){style=1;}
        else if(bom){const canEdit=editable(source,canonical);style=field?numeric?field.source?6:canEdit?(c>=15&&c<23?9:c>=23&&c<31?10:c>=31&&c<39?11:4):5:canEdit?(c>=7&&c<15?8:2):3:0;}
        else if(numeric)style=6;
        const cell='<c r="'+column(c)+(r+1)+'" s="'+style+'"';
        if(numeric&&value!==undefined&&value!==null&&String(value).trim()!==''){
            const text=String(value).trim();
            if(!/^[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?$/.test(text)||!Number.isFinite(Number(text)))throw new Error('Invalid numeric export value.');
            return cell+' t="n"><v>'+String(Number(text))+'</v></c>';
        }
        return cell+' t="inlineStr"><is><t xml:space="preserve">'+xml(value)+'</t></is></c>';
    }).join('')+'</row>').join('');
    const widths=[8,18,32,22,36,22,22,14,22,26,22,48,26,32,14];
    const cols=bom?'<cols>'+Array.from({length:TEMPLATE_VISIBLE},(_,c)=>'<col min="'+(c+1)+'" max="'+(c+1)+'" width="'+(widths[c]||26)+'" customWidth="1"'+(c===0?' hidden="1"':'')+'/>').join('')+'<col min="40" max="'+HEADERS.length+'" width="24" customWidth="1" hidden="1"/></cols>':'<cols>'+display[0].map((_,c)=>'<col min="'+(c+1)+'" max="'+(c+1)+'" width="'+(c===1&&options.information?38:c===2&&options.information?36:c===5&&options.information?64:28)+'" customWidth="1"/>').join('')+'</cols>';
    const locked='<sheetProtection algorithmName="'+protection.algorithmName+'" hashValue="'+protection.hashValue+'" saltValue="'+protection.saltValue+'" spinCount="'+protection.spinCount+'" sheet="1" objects="1" scenarios="1" formatCells="0" formatColumns="0" formatRows="0" insertColumns="1" insertRows="1" insertHyperlinks="1" deleteColumns="1" deleteRows="1" sort="1" autoFilter="0" pivotTables="1" selectLockedCells="0" selectUnlockedCells="0"/>';
    const keys=Object.keys(lovs);
    const controls=bom?data.flatMap((row,i)=>FIELD_DEFINITIONS.flatMap((f,j)=>{
        const key=keys.indexOf(f.name),physical=order.indexOf(j+6);
        if(physical>=TEMPLATE_VISIBLE||!editable(row,j+6)||key<0||!lovs[f.name].length)return [];
        return [{address:column(physical)+(i+count+1),name:'N9Lov'+key,suggestive:!!f.suggestive}];
    })):[];
    const validation=controls.length?'<dataValidations count="'+controls.length+'">'+controls.map(v=>'<dataValidation type="list" allowBlank="1" showErrorMessage="'+(v.suggestive?'0':'1')+'" errorStyle="stop" errorTitle="Select a current value" error="Choose a current Teamcenter LOV value." sqref="'+v.address+'"><formula1>'+v.name+'</formula1></dataValidation>').join('')+'</dataValidations>':'';
    const view=bom?'<pane xSplit="3" ySplit="1" topLeftCell="D2" activePane="bottomRight" state="frozen"/>':'<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>';
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:'+last+'"/><sheetViews><sheetView workbookViewId="0">'+view+'</sheetView></sheetViews><sheetFormatPr defaultRowHeight="20"/>'+cols+'<sheetData>'+content+'</sheetData>'+locked+(bom?'<autoFilter ref="A1:AM'+display.length+'"/>':'')+validation+'</worksheet>';
}
function styles(base){
    const colors=['none','gray125','FF006B87','FFD9D9D9','FFDDEBF7','FFF2CEEF','FFFBE2D5','FFDAF2D0','FFFFFF00'];
    const fill=colors.map((c,i)=>i<2?'<fill><patternFill patternType="'+c+'"/></fill>':'<fill><patternFill patternType="solid"><fgColor rgb="'+c+'"/><bgColor indexed="64"/></patternFill></fill>').join('');
    const xf=(format,fill,locked,font=0,wrap=false)=>'<xf numFmtId="'+format+'" fontId="'+font+'" fillId="'+fill+'" borderId="0" xfId="0" applyNumberFormat="1" applyFill="1" applyFont="1" applyProtection="1"'+(wrap?' applyAlignment="1"':'')+'>'+(wrap?'<alignment wrapText="1" vertical="center"/>':'')+'<protection locked="'+(locked?1:0)+'"/></xf>';
    const formats=[xf(49,0,true),xf(49,2,true,1,true),xf(49,0,false),xf(49,3,true),xf(164,0,false),xf(164,3,true),xf(165,3,true),xf(49,8,true,2,true),xf(49,4,false),xf(164,5,false),xf(164,6,false),xf(164,7,false),xf(49,4,true,2,true),xf(49,5,true,2,true),xf(49,6,true,2,true),xf(49,7,true,2,true),xf(49,0,true,2,true)];
    return '<?xml version="1.0"?><styleSheet xmlns="'+base+'spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0.00########"/><numFmt numFmtId="165" formatCode="0.############"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="10"/><color rgb="FF000000"/><name val="Calibri"/></font></fonts><fills count="9">'+fill+'</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="17">'+formats.join('')+'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
}
export async function createWorkbook(rows,metadata,lovs={}){
    if(rows.length>1048573)throw new Error('BOM exceeds the Excel worksheet row limit.');
    // Project the workbook context without overwriting the saved Form/Audit baselines.
    rows=rows.map(source=>{const row=[...source];row[INPUT_START+MODEL_INDEX]=metadata.RootProjectID||'';return row;});
    lovs=Object.fromEntries(Object.entries(lovs).map(([name,values])=>[name,[...new Set(values)].sort()]));
    const keys=Object.keys(lovs),max=Math.max(0,...Object.values(lovs).map(v=>v.length));
    const lists=keys.length?[keys,...Array.from({length:max},(_,i)=>keys.map(k=>lovs[k][i]||''))]:[['No LOV values']];
    const names=keys.map((k,i)=>lovs[k].length?'<definedName name="N9Lov'+i+'">Project_Ids!$'+column(i)+'$2:$'+column(i)+'$'+(lovs[k].length+1)+'</definedName>':'').join('');
    const information=[['No.','Real Name','Display Name','Exclusive','Carried Over','Remark'],...FIELD_DEFINITIONS.map(f=>[f.number,f.name,f.label,f.source?'-':String(f.exclusive),f.source?'-':String(f.carryover),f.source?'Read-only from TC_Project':f.name==='p99_ModelAssign'?'Read-only: automatically populated from the level-0 vehicle owning project':f.kind==='double'?'Manual cost input':f.kind==='boolean'?'True / False dropdown':f.suggestive?'Current Teamcenter LOV; other vendor names allowed':f.lov?'Current Teamcenter LOV':'Text input'])];
    const info=[['Setting','Value'],...Object.entries(metadata),['Template','Client ExcelTemplate column order; sample p99 properties mapped to current n9 properties.'],['FieldLayout','A:F part identity; G:O shared inputs; P:W Target; X:AE Internal Estimate; AF:AM Vendor Quote. Project settings are on a separate read-only sheet.'],['Formatting','Column widths, row heights and cell formatting are allowed. Numeric costs use normal decimal display.'],['Protection','Only applicable inputs on valid costing rows are unlocked. Identities, project context, technical metadata and inapplicable inputs are locked. Resizing and filtering are allowed; entire-row deletion is blocked.'],['ProtectionLimit','Import independently validates identities, project classification, forms, current values and native Audit history.']];
    info.push(['ProjectSettingsBaseline',JSON.stringify(projectSettings(rows))]);
    const protection=await createProtection(),zip=new JSZip(),base='http://schemas.openxmlformats.org/';
    const sheets=[{name:'ExcelTemplate',data:[HEADERS,...rows],bom:true},{name:'Costing_Information',data:information,options:{information:true,numericColumns:[0]}},{name:'Project_Settings',data:projectSettings(rows),options:{numericColumns:Array.from({length:13},(_,i)=>i+2)}},{name:'Export_Info',data:info,hidden:true},{name:'Project_Ids',data:lists,hidden:true}];
    zip.file('[Content_Types].xml','<?xml version="1.0"?><Types xmlns="'+base+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+sheets.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>');
    zip.file('_rels/.rels','<?xml version="1.0"?><Relationships xmlns="'+base+'package/2006/relationships"><Relationship Id="rId1" Type="'+base+'officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
    zip.file('xl/workbook.xml','<?xml version="1.0"?><workbook xmlns="'+base+'spreadsheetml/2006/main" xmlns:r="'+base+'officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets>'+sheets.map((s,i)=>'<sheet name="'+s.name+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"'+(s.hidden?' state="veryHidden"':'')+'/>').join('')+'</sheets>'+(names?'<definedNames>'+names+'</definedNames>':'')+'</workbook>');
    zip.file('xl/_rels/workbook.xml.rels','<?xml version="1.0"?><Relationships xmlns="'+base+'package/2006/relationships">'+sheets.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+base+'officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rId6" Type="'+base+'officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
    zip.file('xl/styles.xml',styles(base));
    sheets.forEach((s,i)=>zip.file('xl/worksheets/sheet'+(i+1)+'.xml',worksheet(s.data,!!s.bom,protection,lovs,s.options)));
    return zip.generateAsync({type:'uint8array',compression:'DEFLATE'});
}
export default {createWorkbook};
