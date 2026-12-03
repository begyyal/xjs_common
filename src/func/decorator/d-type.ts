import { Ctor, Type } from "../../const/types";
import { XjsErr } from "../../obj/xjs-err";
import { UType } from "../u-type";
import { UObj } from "../u-obj";
import { XjsErrCode } from "../../const/xjs-err-code";

export const smbl_tm = Symbol.for("xjs:typeMap");
export interface TypeDesc {
    /** express primitive type or `object` listed in {@link Type}. */
    t?: Type;
    /** express required. */
    req?: boolean;
    reqDummyValue?: any;
    /** type description of each value in an array. */
    ary?: TypeDesc;
    /** express class of the property decorated with {@link DType}. */
    cls?: Ctor;
    /** type description of each value in a record object. */
    rcd?: TypeDesc;
}
type BasicTypeDesc = TypeDesc & { ary?: never, obj?: never, rcd?: never };
type ArrayTypeDesc = TypeDesc & { t?: never, obj?: never, rcd?: never };
type ClassTypeDesc = TypeDesc & { t?: never, ary?: never, rcd?: never };
type RecordTypeDesc = TypeDesc & { t?: never, ary?: never, obj?: never };
type AnyTypeDesc = BasicTypeDesc | ArrayTypeDesc | ClassTypeDesc | RecordTypeDesc;
export type TypeMap = Record<string, TypeDesc>;
/** 
 * decorators to be validated by {@link UType.validate},
 * and to be cropped by {@link UObj.crop}.
 */
export namespace DType {
    /** express `string` property. */
    export function string(target: Object, propKey: string): void {
        setTypeDesc(target, propKey, Type.string);
    }
    /** express `number` property. */
    export function number(target: Object, propKey: string): void {
        setTypeDesc(target, propKey, Type.number);
    }
    /** express `boolean` property. */
    export function boolean(target: Object, propKey: string): void {
        setTypeDesc(target, propKey, Type.boolean);
    }
    function setTypeDesc(target: Object, propKey: string, t: Type): void {
        setDesc(target, propKey, (td) => {
            if (td.t) throw new XjsErr(XjsErrCode.DType, "decorator to express type is duplicate.");
            td.t = t;
        });
    }
    /** expresses a required property. */
    export function required(target: Object, propKey: string): void;
    export function required(dummyValue: any): (target: Object, propKey: string) => void;
    export function required(targetOrDummy: any, propKey?: string): void | ((target: Object, propKey: string) => void) {
        if (propKey) setDesc(targetOrDummy, propKey, td => td.req = true);
        else return (target: Object, propKey: string) => setDesc(target, propKey, td => { td.req = true; td.reqDummyValue = targetOrDummy; });
    }
    /**
     * expresses an array.
     * @param elmDesc {@link TypeDesc} or {@link Ctor|class constructor type}.
     */
    export function array(elmDesc: AnyTypeDesc | Ctor = {}): (target: Object, propKey: string) => void {
        return (target: Object, propKey: string) => setDesc(target, propKey,
            (td) => UType.isFunction(elmDesc) ? td.ary = { cls: elmDesc } : td.ary = elmDesc);
    }
    /**
     * expresses a record object. note that this may allows an array type because an array type has essentialy an object type.
     * @param elmDesc {@link TypeDesc} or {@link Ctor|class constructor type}.
     */
    export function record(elmDesc: AnyTypeDesc | Ctor = {}): (target: Object, propKey: string) => void {
        return (target: Object, propKey: string) => setDesc(target, propKey,
            (td) => UType.isFunction(elmDesc) ? td.rcd = { cls: elmDesc } : td.rcd = elmDesc);
    }
    /**
     * expresses an object which has properties that specified class express with {@link DType}. 
     * @param ctor {@link Ctor|class constructor type}.
     */
    export function object(ctor: Ctor): (target: Object, propKey: string) => void {
        return (target: Object, propKey: string) => setDesc(target, propKey, (td) => td.cls = ctor);
    }
    export function keep(target: Object, propKey: string): void {
        setDesc(target, propKey, (_) => { });
    }
    function setDesc(target: Object, propKey: string, setter: (td: TypeDesc) => void): void {
        const map: TypeMap = (target as any)[smbl_tm] ? Object.assign({}, (target as any)[smbl_tm]) : {};
        map[propKey] ??= { req: false };
        const td = map[propKey];
        setter(td);
        const structualDescs = [[td.ary, "array"], [td.cls, "class"], [td.rcd, "record"]].filter(e => e[0]);
        if (structualDescs.length > 0) {
            let ex1 = null, ex2 = null;
            if (td.t) { ex1 = "type"; ex2 = structualDescs[0][1]; }
            if (structualDescs.length > 1) { ex1 = structualDescs[0][1]; ex2 = structualDescs[1][1]; }
            if (ex1 && ex2) throw new XjsErr(XjsErrCode.DType, `decorator to express ${ex1} and ${ex2} are exclusive.`);
        }
        Object.defineProperty(target, smbl_tm, { value: map, configurable: true });
    }
    /** returns decorated property keys with {@link DType}. */
    export function keys(ctor: Ctor): string[] {
        const tm = new ctor()[smbl_tm];
        return tm ? Object.keys(tm) : [];
    }
}
