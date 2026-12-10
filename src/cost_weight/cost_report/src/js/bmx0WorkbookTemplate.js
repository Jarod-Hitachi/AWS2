/**
 * @module js/bmx0WorkbookTemplate
 */
/** Client template presentation; canonical PLMXML/Audit property order is unchanged. */
import {FIELD_DEFINITIONS, INPUT_DEFINITIONS, INPUT_START, PROJECT_DEFINITIONS} from 'js/bmx0CostingFields';
import {HEADERS, EXCLUSIVE, CARRIED} from 'js/bmx0ExportCore';
// Presentation order only: retain canonical field order for Audit, baselines and import.
const costGroups = ['Target-Val', 'Int-Est', 'Ven-Quote'];
const displayInputs = [
    ...INPUT_DEFINITIONS.filter(field => !costGroups.includes(field.group)),
    ...costGroups.flatMap(group => {
        const fields = INPUT_DEFINITIONS.filter(field => field.group === group);
        return [...fields.filter(field => !field.name.endsWith('_RM')),
            ...fields.filter(field => field.name.endsWith('_RM'))];
    })
];
const first=[HEADERS.indexOf('_RowId'),0,3,5,HEADERS.indexOf('_RelationInternalName'),4,
    ...displayInputs.map(field=>INPUT_START+INPUT_DEFINITIONS.indexOf(field))];
export const TEMPLATE_ORDER=[...first,...HEADERS.map((_,i)=>i).filter(i=>!first.includes(i))];
export const TEMPLATE_VISIBLE=39;
export const TEMPLATE_REAL_HEADERS=['No.','item_id','object_name (reference)','Part Type (derived)','relation','owning_project',
    ...displayInputs.map(f=>f.name),...TEMPLATE_ORDER.slice(TEMPLATE_VISIBLE).map(i=>HEADERS[i])];
export const TEMPLATE_LABEL_HEADERS=['No.','Part Number','Part Name','Part Type','Relation','Owning Project',
    ...displayInputs.map(f=>f.label),...TEMPLATE_ORDER.slice(TEMPLATE_VISIBLE).map(i=>HEADERS[i])];
export const TEMPLATE_SOURCE_HEADERS=TEMPLATE_ORDER.map((_,i)=>i===1||i===2||i===4||i===5?'item_rev':i===0||i===3?'bomline':i===6?'costing_form':'');
export function templateDisplay(value,canonical){
    if(canonical===5){if(value===EXCLUSIVE+' [Exclusive part]')return 'Exclusive_Part';if(value===CARRIED+' [Carried Over]')return 'CarryOver_Part';}
    const field=FIELD_DEFINITIONS[canonical-6];
    if(field?.kind==='boolean'){if(/^(1|true)$/i.test(String(value)))return 'True';if(/^(0|false)$/i.test(String(value)))return 'False';}
    return value;
}
export function templateCanonical(value,canonical){
    if(canonical===5){if(value==='Exclusive_Part')return EXCLUSIVE+' [Exclusive part]';if(value==='CarryOver_Part')return CARRIED+' [Carried Over]';}
    return value;
}
export function projectSettings(rows){
    const projects=new Map();
    for(const row of rows){
        const relation=row[HEADERS.indexOf('_RelationInternalName')];
        if(relation!==EXCLUSIVE&&relation!==CARRIED)continue;
        const carried=relation===CARRIED;
        const id=row[HEADERS.indexOf(carried?'_VehicleProjectID':'Projects')];
        if(!id)continue;
        const values=row.slice(6,6+PROJECT_DEFINITIONS.length);
        if(projects.has(id)&&projects.get(id).some((v,i)=>v!==values[i]))throw new Error('Project settings changed during export. Export again.');
        projects.set(id,values);
    }
    return [['Project ID',...PROJECT_DEFINITIONS.map(f=>f.label)],...Array.from(projects,([id,values])=>[id,...values])];
}
