#!/usr/bin/env node
import { readFileSync } from "node:fs";
import process from "node:process";
var DEFAULT_CONFIG = {
	lang: void 0,
	message: void 0,
	abortEarly: void 0,
	abortPipeEarly: void 0
};
/**
* Returns the global configuration.
*
* @param config The config to merge.
*
* @returns The configuration.
*/
/* @__NO_SIDE_EFFECTS__ */
function getGlobalConfig(config$1) {
	if (!config$1 && true) return DEFAULT_CONFIG;
	return {
		lang: config$1?.lang ?? void 0,
		message: config$1?.message,
		abortEarly: config$1?.abortEarly ?? void 0,
		abortPipeEarly: config$1?.abortPipeEarly ?? void 0
	};
}
/**
* Stringifies an unknown input to a literal or type string.
*
* @param input The unknown input.
*
* @returns A literal or type string.
*
* @internal
*/
/* @__NO_SIDE_EFFECTS__ */
function _stringify(input) {
	const type = typeof input;
	if (type === "string") return `"${input}"`;
	if (type === "number" || type === "bigint" || type === "boolean") return `${input}`;
	if (type === "object" || type === "function") return (input && Object.getPrototypeOf(input)?.constructor?.name) ?? "null";
	return type;
}
/**
* Adds an issue to the dataset.
*
* @param context The issue context.
* @param label The issue label.
* @param dataset The input dataset.
* @param config The configuration.
* @param other The optional props.
*
* @internal
*/
function _addIssue(context, label, dataset, config$1, other) {
	const input = other && "input" in other ? other.input : dataset.value;
	const expected = other?.expected ?? context.expects ?? null;
	const received = other?.received ?? /* @__PURE__ */ _stringify(input);
	const issue = {
		kind: context.kind,
		type: context.type,
		input,
		expected,
		received,
		message: `Invalid ${label}: ${expected ? `Expected ${expected} but r` : "R"}eceived ${received}`,
		requirement: context.requirement,
		path: other?.path,
		issues: other?.issues,
		lang: config$1.lang,
		abortEarly: config$1.abortEarly,
		abortPipeEarly: config$1.abortPipeEarly
	};
	const isSchema = context.kind === "schema";
	const message$1 = other?.message ?? context.message ?? (context.reference, issue.lang, void 0) ?? (isSchema ? (issue.lang, void 0) : null) ?? config$1.message ?? (issue.lang, void 0);
	if (message$1 !== void 0) issue.message = typeof message$1 === "function" ? message$1(issue) : message$1;
	if (isSchema) dataset.typed = false;
	if (dataset.issues) dataset.issues.push(issue);
	else dataset.issues = [issue];
}
var textEncoder;
/**
* Returns the byte count of the input.
*
* @param input The input to be measured.
*
* @returns The byte count.
*
* @internal
*/
/* @__NO_SIDE_EFFECTS__ */
function _getByteCount(input) {
	if (!textEncoder) textEncoder = new TextEncoder();
	return textEncoder.encode(input).length;
}
/**
* Compares two values using the SameValueZero algorithm, which treats `NaN`
* as equal to itself unlike `===`.
*
* @param value1 The first value.
* @param value2 The second value.
*
* @returns Whether the values are equal.
*
* @internal
*/
/* @__NO_SIDE_EFFECTS__ */
function _isSameValueZero(value1, value2) {
	return value1 === value2 || Number.isNaN(value1) && Number.isNaN(value2);
}
/**
* Disallows inherited object properties and prevents object prototype
* pollution by disallowing certain keys.
*
* @param object The object to check.
* @param key The key to check.
*
* @returns Whether the key is allowed.
*
* @internal
*/
/* @__NO_SIDE_EFFECTS__ */
function _isValidObjectKey(object$1, key) {
	return Object.prototype.hasOwnProperty.call(object$1, key) && key !== "__proto__" && key !== "prototype" && key !== "constructor";
}
/**
* Joins multiple `expects` values with the given separator.
*
* @param values The `expects` values.
* @param separator The separator.
*
* @returns The joined `expects` property.
*
* @internal
*/
/* @__NO_SIDE_EFFECTS__ */
function _joinExpects(values$1, separator) {
	const list = [...new Set(values$1)];
	if (list.length > 1) return `(${list.join(` ${separator} `)})`;
	return list[0] ?? "never";
}
/**
* Eagerly creates and attaches the Standard Schema properties of a schema.
*
* Hint: The contextual `this` type includes the standard properties that are
* attached before the schema is returned.
*
* @param schema The schema to attach standard properties to.
*
* @returns The schema with standard properties attached.
*
* @internal
*/
function _standardSchema(schema) {
	schema["~standard"] = {
		version: 1,
		vendor: "valibot",
		validate: (value$1) => schema["~run"]({ value: value$1 }, /* @__PURE__ */ getGlobalConfig())
	};
	return schema;
}
/* @__NO_SIDE_EFFECTS__ */
function check(requirement, message$1) {
	return {
		kind: "validation",
		type: "check",
		reference: check,
		async: false,
		expects: null,
		requirement,
		message: message$1,
		"~run"(dataset, config$1) {
			if (dataset.typed && !this.requirement(dataset.value)) _addIssue(this, "input", dataset, config$1);
			return dataset;
		}
	};
}
/* @__NO_SIDE_EFFECTS__ */
function integer(message$1) {
	return {
		kind: "validation",
		type: "integer",
		reference: integer,
		async: false,
		expects: null,
		requirement: Number.isInteger,
		message: message$1,
		"~run"(dataset, config$1) {
			if (dataset.typed && !this.requirement(dataset.value)) _addIssue(this, "integer", dataset, config$1);
			return dataset;
		}
	};
}
/* @__NO_SIDE_EFFECTS__ */
function maxBytes(requirement, message$1) {
	return {
		kind: "validation",
		type: "max_bytes",
		reference: maxBytes,
		async: false,
		expects: `<=${requirement}`,
		requirement,
		message: message$1,
		"~run"(dataset, config$1) {
			if (dataset.typed) {
				const length$1 = /* @__PURE__ */ _getByteCount(dataset.value);
				if (length$1 > this.requirement) _addIssue(this, "bytes", dataset, config$1, { received: `${length$1}` });
			}
			return dataset;
		}
	};
}
/* @__NO_SIDE_EFFECTS__ */
function maxValue(requirement, message$1) {
	return {
		kind: "validation",
		type: "max_value",
		reference: maxValue,
		async: false,
		expects: `<=${requirement instanceof Date ? requirement.toJSON() : /* @__PURE__ */ _stringify(requirement)}`,
		requirement,
		message: message$1,
		"~run"(dataset, config$1) {
			if (dataset.typed && !(dataset.value <= this.requirement)) _addIssue(this, "value", dataset, config$1, { received: dataset.value instanceof Date ? dataset.value.toJSON() : /* @__PURE__ */ _stringify(dataset.value) });
			return dataset;
		}
	};
}
/* @__NO_SIDE_EFFECTS__ */
function minLength(requirement, message$1) {
	return {
		kind: "validation",
		type: "min_length",
		reference: minLength,
		async: false,
		expects: `>=${requirement}`,
		requirement,
		message: message$1,
		"~run"(dataset, config$1) {
			if (dataset.typed && dataset.value.length < this.requirement) _addIssue(this, "length", dataset, config$1, { received: `${dataset.value.length}` });
			return dataset;
		}
	};
}
/* @__NO_SIDE_EFFECTS__ */
function minValue(requirement, message$1) {
	return {
		kind: "validation",
		type: "min_value",
		reference: minValue,
		async: false,
		expects: `>=${requirement instanceof Date ? requirement.toJSON() : /* @__PURE__ */ _stringify(requirement)}`,
		requirement,
		message: message$1,
		"~run"(dataset, config$1) {
			if (dataset.typed && !(dataset.value >= this.requirement)) _addIssue(this, "value", dataset, config$1, { received: dataset.value instanceof Date ? dataset.value.toJSON() : /* @__PURE__ */ _stringify(dataset.value) });
			return dataset;
		}
	};
}
/**
* Checks if a dataset is partially typed.
*
* @param dataset The dataset to check.
* @param paths The paths to check.
*
* @returns Whether it is partially typed.
*
* @internal
*/
/* @__NO_SIDE_EFFECTS__ */
function _isPartiallyTyped(dataset, paths) {
	if (dataset.issues) for (const path of paths) for (const issue of dataset.issues) {
		let typed = false;
		const bound = Math.min(path.length, issue.path?.length ?? 0);
		for (let index = 0; index < bound; index++) if (path[index] !== issue.path[index].key && (path[index] !== "$" || issue.path[index].type !== "array")) {
			typed = true;
			break;
		}
		if (!typed) return false;
	}
	return true;
}
/* @__NO_SIDE_EFFECTS__ */
function partialCheck(paths, requirement, message$1) {
	return {
		kind: "validation",
		type: "partial_check",
		reference: partialCheck,
		async: false,
		expects: null,
		paths,
		requirement,
		message: message$1,
		"~run"(dataset, config$1) {
			if ((dataset.typed || /* @__PURE__ */ _isPartiallyTyped(dataset, paths)) && !this.requirement(dataset.value)) _addIssue(this, "input", dataset, config$1);
			return dataset;
		}
	};
}
/**
* Creates a raw check validation action.
*
* @param action The validation action.
*
* @returns A raw check action.
*/
/* @__NO_SIDE_EFFECTS__ */
function rawCheck(action) {
	return {
		kind: "validation",
		type: "raw_check",
		reference: rawCheck,
		async: false,
		expects: null,
		"~run"(dataset, config$1) {
			action({
				dataset,
				config: config$1,
				addIssue: (info) => _addIssue(this, info?.label ?? "input", dataset, config$1, info)
			});
			return dataset;
		}
	};
}
/* @__NO_SIDE_EFFECTS__ */
function regex(requirement, message$1) {
	return {
		kind: "validation",
		type: "regex",
		reference: regex,
		async: false,
		expects: `${requirement}`,
		requirement,
		message: message$1,
		"~run"(dataset, config$1) {
			if (dataset.typed && !this.requirement.test(dataset.value)) _addIssue(this, "format", dataset, config$1);
			return dataset;
		}
	};
}
/**
* Creates a custom transformation action.
*
* @param operation The transformation operation.
*
* @returns A transform action.
*/
/* @__NO_SIDE_EFFECTS__ */
function transform(operation) {
	return {
		kind: "transformation",
		type: "transform",
		reference: transform,
		async: false,
		operation,
		"~run"(dataset) {
			dataset.value = this.operation(dataset.value);
			return dataset;
		}
	};
}
/**
* Returns the fallback value of the schema.
*
* @param schema The schema to get it from.
* @param dataset The output dataset if available.
* @param config The config if available.
*
* @returns The fallback value.
*/
/* @__NO_SIDE_EFFECTS__ */
function getFallback(schema, dataset, config$1) {
	return typeof schema.fallback === "function" ? schema.fallback(dataset, config$1) : schema.fallback;
}
/**
* Forwards the issues of the passed validation action.
*
* @param action The validation action.
* @param path The path to forward the issues to.
*
* @returns The modified action.
*/
/* @__NO_SIDE_EFFECTS__ */
function forward(action, path) {
	return {
		...action,
		"~run"(dataset, config$1) {
			const prevIssues = dataset.issues && [...dataset.issues];
			dataset = action["~run"](dataset, config$1);
			if (dataset.issues) {
				for (const issue of dataset.issues) if (!prevIssues?.includes(issue)) {
					let pathInput = dataset.value;
					for (const key of path) {
						const pathValue = pathInput[key];
						const pathItem = {
							type: "unknown",
							origin: "value",
							input: pathInput,
							key,
							value: pathValue
						};
						if (issue.path) issue.path.push(pathItem);
						else issue.path = [pathItem];
						if (!pathValue) break;
						pathInput = pathValue;
					}
				}
			}
			return dataset;
		}
	};
}
/**
* Returns the default value of the schema.
*
* @param schema The schema to get it from.
* @param dataset The input dataset if available.
* @param config The config if available.
*
* @returns The default value.
*/
/* @__NO_SIDE_EFFECTS__ */
function getDefault(schema, dataset, config$1) {
	return typeof schema.default === "function" ? schema.default(dataset, config$1) : schema.default;
}
/* @__NO_SIDE_EFFECTS__ */
function array(item, message$1) {
	return _standardSchema({
		kind: "schema",
		type: "array",
		reference: array,
		expects: "Array",
		async: false,
		item,
		message: message$1,
		"~run"(dataset, config$1) {
			const input = dataset.value;
			if (Array.isArray(input)) {
				dataset.typed = true;
				dataset.value = [];
				for (let key = 0; key < input.length; key++) {
					const value$1 = input[key];
					const itemDataset = this.item["~run"]({ value: value$1 }, config$1);
					if (itemDataset.issues) {
						const pathItem = {
							type: "array",
							origin: "value",
							input,
							key,
							value: value$1
						};
						for (const issue of itemDataset.issues) {
							if (issue.path) issue.path.unshift(pathItem);
							else issue.path = [pathItem];
							dataset.issues?.push(issue);
						}
						if (!dataset.issues) dataset.issues = itemDataset.issues;
						if (config$1.abortEarly) {
							dataset.typed = false;
							break;
						}
					}
					if (!itemDataset.typed) dataset.typed = false;
					dataset.value.push(itemDataset.value);
				}
			} else _addIssue(this, "type", dataset, config$1);
			return dataset;
		}
	});
}
/* @__NO_SIDE_EFFECTS__ */
function boolean(message$1) {
	return _standardSchema({
		kind: "schema",
		type: "boolean",
		reference: boolean,
		expects: "boolean",
		async: false,
		message: message$1,
		"~run"(dataset, config$1) {
			if (typeof dataset.value === "boolean") dataset.typed = true;
			else _addIssue(this, "type", dataset, config$1);
			return dataset;
		}
	});
}
/* @__NO_SIDE_EFFECTS__ */
function custom(check$1, message$1) {
	return _standardSchema({
		kind: "schema",
		type: "custom",
		reference: custom,
		expects: "unknown",
		async: false,
		check: check$1,
		message: message$1,
		"~run"(dataset, config$1) {
			if (this.check(dataset.value)) dataset.typed = true;
			else _addIssue(this, "type", dataset, config$1);
			return dataset;
		}
	});
}
/* @__NO_SIDE_EFFECTS__ */
function exactOptional(wrapped, default_) {
	return _standardSchema({
		kind: "schema",
		type: "exact_optional",
		reference: exactOptional,
		expects: wrapped.expects,
		async: false,
		wrapped,
		default: default_,
		"~run"(dataset, config$1) {
			return this.wrapped["~run"](dataset, config$1);
		}
	});
}
/**
* Merges two values into one single output.
*
* @param value1 First value.
* @param value2 Second value.
*
* @returns The merge dataset.
*
* @internal
*/
/* @__NO_SIDE_EFFECTS__ */
function _merge(value1, value2) {
	if (typeof value1 === typeof value2) {
		if (/* @__PURE__ */ _isSameValueZero(value1, value2) || value1 instanceof Date && value2 instanceof Date && /* @__PURE__ */ _isSameValueZero(+value1, +value2)) return { value: value1 };
		if (value1 && value2 && value1.constructor === Object && value2.constructor === Object) {
			const nextValue = {
				...value1,
				...value2
			};
			for (const key in value2) if (Object.prototype.hasOwnProperty.call(value1, key) && Object.prototype.hasOwnProperty.call(value2, key)) {
				const dataset = /* @__PURE__ */ _merge(value1[key], value2[key]);
				if (dataset.issue) return dataset;
				nextValue[key] = dataset.value;
			}
			return { value: nextValue };
		}
		if (Array.isArray(value1) && Array.isArray(value2)) {
			if (value1.length === value2.length) {
				const nextValue = [...value1];
				for (let index = 0; index < value1.length; index++) {
					const dataset = /* @__PURE__ */ _merge(value1[index], value2[index]);
					if (dataset.issue) return dataset;
					nextValue[index] = dataset.value;
				}
				return { value: nextValue };
			}
		}
	}
	return { issue: true };
}
/* @__NO_SIDE_EFFECTS__ */
function intersect(options, message$1) {
	return _standardSchema({
		kind: "schema",
		type: "intersect",
		reference: intersect,
		expects: /* @__PURE__ */ _joinExpects(options.map((option) => option.expects), "&"),
		async: false,
		options,
		message: message$1,
		"~run"(dataset, config$1) {
			if (this.options.length) {
				const input = dataset.value;
				let outputs;
				dataset.typed = true;
				for (const schema of this.options) {
					const optionDataset = schema["~run"]({ value: input }, config$1);
					if (optionDataset.issues) {
						if (dataset.issues) for (const issue of optionDataset.issues) dataset.issues.push(issue);
						else dataset.issues = optionDataset.issues;
						if (config$1.abortEarly) {
							dataset.typed = false;
							break;
						}
					}
					if (!optionDataset.typed) dataset.typed = false;
					if (dataset.typed) if (outputs) outputs.push(optionDataset.value);
					else outputs = [optionDataset.value];
				}
				if (dataset.typed) {
					dataset.value = outputs[0];
					for (let index = 1; index < outputs.length; index++) {
						const mergeDataset = /* @__PURE__ */ _merge(dataset.value, outputs[index]);
						if (mergeDataset.issue) {
							_addIssue(this, "type", dataset, config$1, { received: "unknown" });
							break;
						}
						dataset.value = mergeDataset.value;
					}
				}
			} else _addIssue(this, "type", dataset, config$1);
			return dataset;
		}
	});
}
/**
* Creates a lazy schema.
*
* @param getter The schema getter.
*
* @returns A lazy schema.
*/
/* @__NO_SIDE_EFFECTS__ */
function lazy(getter) {
	return _standardSchema({
		kind: "schema",
		type: "lazy",
		reference: lazy,
		expects: "unknown",
		async: false,
		getter,
		"~run"(dataset, config$1) {
			return this.getter(dataset.value)["~run"](dataset, config$1);
		}
	});
}
/* @__NO_SIDE_EFFECTS__ */
function literal(literal_, message$1) {
	return _standardSchema({
		kind: "schema",
		type: "literal",
		reference: literal,
		expects: /* @__PURE__ */ _stringify(literal_),
		async: false,
		literal: literal_,
		message: message$1,
		"~run"(dataset, config$1) {
			if (/* @__PURE__ */ _isSameValueZero(dataset.value, this.literal)) dataset.typed = true;
			else _addIssue(this, "type", dataset, config$1);
			return dataset;
		}
	});
}
/* @__NO_SIDE_EFFECTS__ */
function looseObject(entries$1, message$1) {
	return _standardSchema({
		kind: "schema",
		type: "loose_object",
		reference: looseObject,
		expects: "Object",
		async: false,
		entries: entries$1,
		message: message$1,
		"~run"(dataset, config$1) {
			const input = dataset.value;
			if (input && typeof input === "object") {
				dataset.typed = true;
				dataset.value = {};
				for (const key in this.entries) {
					const valueSchema = this.entries[key];
					const isKeyPresent = key in input;
					if (isKeyPresent || (valueSchema.type === "exact_optional" || valueSchema.type === "optional" || valueSchema.type === "nullish") && valueSchema.default !== void 0) {
						const value$1 = isKeyPresent ? input[key] : /* @__PURE__ */ getDefault(valueSchema);
						const valueDataset = valueSchema["~run"]({ value: value$1 }, config$1);
						if (valueDataset.issues) {
							const pathItem = {
								type: "object",
								origin: "value",
								input,
								key,
								value: value$1
							};
							for (const issue of valueDataset.issues) {
								if (issue.path) issue.path.unshift(pathItem);
								else issue.path = [pathItem];
								dataset.issues?.push(issue);
							}
							if (!dataset.issues) dataset.issues = valueDataset.issues;
							if (config$1.abortEarly) {
								dataset.typed = false;
								break;
							}
						}
						if (!valueDataset.typed) dataset.typed = false;
						dataset.value[key] = valueDataset.value;
					} else if (valueSchema.fallback !== void 0) dataset.value[key] = /* @__PURE__ */ getFallback(valueSchema);
					else if (valueSchema.type !== "exact_optional" && valueSchema.type !== "optional" && valueSchema.type !== "nullish") {
						_addIssue(this, "key", dataset, config$1, {
							input: void 0,
							expected: `"${key}"`,
							path: [{
								type: "object",
								origin: "key",
								input,
								key,
								value: input[key]
							}]
						});
						if (config$1.abortEarly) break;
					}
				}
				if (!dataset.issues || !config$1.abortEarly) {
					for (const key in input) if (/* @__PURE__ */ _isValidObjectKey(input, key) && !Object.prototype.hasOwnProperty.call(this.entries, key)) dataset.value[key] = input[key];
				}
			} else _addIssue(this, "type", dataset, config$1);
			return dataset;
		}
	});
}
/* @__NO_SIDE_EFFECTS__ */
function never(message$1) {
	return _standardSchema({
		kind: "schema",
		type: "never",
		reference: never,
		expects: "never",
		async: false,
		message: message$1,
		"~run"(dataset, config$1) {
			_addIssue(this, "type", dataset, config$1);
			return dataset;
		}
	});
}
/* @__NO_SIDE_EFFECTS__ */
function number(message$1) {
	return _standardSchema({
		kind: "schema",
		type: "number",
		reference: number,
		expects: "number",
		async: false,
		message: message$1,
		"~run"(dataset, config$1) {
			if (typeof dataset.value === "number" && !isNaN(dataset.value)) dataset.typed = true;
			else _addIssue(this, "type", dataset, config$1);
			return dataset;
		}
	});
}
/* @__NO_SIDE_EFFECTS__ */
function object(entries$1, message$1) {
	return _standardSchema({
		kind: "schema",
		type: "object",
		reference: object,
		expects: "Object",
		async: false,
		entries: entries$1,
		message: message$1,
		"~run"(dataset, config$1) {
			const input = dataset.value;
			if (input && typeof input === "object") {
				dataset.typed = true;
				dataset.value = {};
				for (const key in this.entries) {
					const valueSchema = this.entries[key];
					const isKeyPresent = key in input;
					if (isKeyPresent || (valueSchema.type === "exact_optional" || valueSchema.type === "optional" || valueSchema.type === "nullish") && valueSchema.default !== void 0) {
						const value$1 = isKeyPresent ? input[key] : /* @__PURE__ */ getDefault(valueSchema);
						const valueDataset = valueSchema["~run"]({ value: value$1 }, config$1);
						if (valueDataset.issues) {
							const pathItem = {
								type: "object",
								origin: "value",
								input,
								key,
								value: value$1
							};
							for (const issue of valueDataset.issues) {
								if (issue.path) issue.path.unshift(pathItem);
								else issue.path = [pathItem];
								dataset.issues?.push(issue);
							}
							if (!dataset.issues) dataset.issues = valueDataset.issues;
							if (config$1.abortEarly) {
								dataset.typed = false;
								break;
							}
						}
						if (!valueDataset.typed) dataset.typed = false;
						dataset.value[key] = valueDataset.value;
					} else if (valueSchema.fallback !== void 0) dataset.value[key] = /* @__PURE__ */ getFallback(valueSchema);
					else if (valueSchema.type !== "exact_optional" && valueSchema.type !== "optional" && valueSchema.type !== "nullish") {
						_addIssue(this, "key", dataset, config$1, {
							input: void 0,
							expected: `"${key}"`,
							path: [{
								type: "object",
								origin: "key",
								input,
								key,
								value: input[key]
							}]
						});
						if (config$1.abortEarly) break;
					}
				}
			} else _addIssue(this, "type", dataset, config$1);
			return dataset;
		}
	});
}
/* @__NO_SIDE_EFFECTS__ */
function optional(wrapped, default_) {
	return _standardSchema({
		kind: "schema",
		type: "optional",
		reference: optional,
		expects: `(${wrapped.expects} | undefined)`,
		async: false,
		wrapped,
		default: default_,
		"~run"(dataset, config$1) {
			if (dataset.value === void 0) {
				if (this.default !== void 0) dataset.value = /* @__PURE__ */ getDefault(this, dataset, config$1);
				if (dataset.value === void 0) {
					dataset.typed = true;
					return dataset;
				}
			}
			return this.wrapped["~run"](dataset, config$1);
		}
	});
}
/* @__NO_SIDE_EFFECTS__ */
function string(message$1) {
	return _standardSchema({
		kind: "schema",
		type: "string",
		reference: string,
		expects: "string",
		async: false,
		message: message$1,
		"~run"(dataset, config$1) {
			if (typeof dataset.value === "string") dataset.typed = true;
			else _addIssue(this, "type", dataset, config$1);
			return dataset;
		}
	});
}
/* @__NO_SIDE_EFFECTS__ */
function pipe(...pipe$1) {
	return _standardSchema({
		...pipe$1[0],
		pipe: pipe$1,
		"~run"(dataset, config$1) {
			for (const item of pipe$1) if (item.kind !== "metadata") {
				if (dataset.issues && (item.kind === "schema" || item.kind === "transformation")) {
					dataset.typed = false;
					break;
				}
				if (!dataset.issues || !config$1.abortEarly && !config$1.abortPipeEarly) dataset = item["~run"](dataset, config$1);
			}
			return dataset;
		}
	});
}
/**
* Parses an unknown input based on a schema.
*
* @param schema The schema to be used.
* @param input The input to be parsed.
* @param config The parse configuration.
*
* @returns The parse result.
*/
/* @__NO_SIDE_EFFECTS__ */
function safeParse(schema, input, config$1) {
	const dataset = schema["~run"]({ value: input }, /* @__PURE__ */ getGlobalConfig(config$1));
	return {
		typed: dataset.typed,
		success: !dataset.issues,
		output: dataset.value,
		issues: dataset.issues
	};
}
// src/jscalendar/timeZoneNames.ts
var TIME_ZONE_NAMES = /* @__PURE__ */ new Set([
	"Africa/Abidjan",
	"Africa/Accra",
	"Africa/Addis_Ababa",
	"Africa/Algiers",
	"Africa/Asmara",
	"Africa/Asmera",
	"Africa/Bamako",
	"Africa/Bangui",
	"Africa/Banjul",
	"Africa/Bissau",
	"Africa/Blantyre",
	"Africa/Brazzaville",
	"Africa/Bujumbura",
	"Africa/Cairo",
	"Africa/Casablanca",
	"Africa/Ceuta",
	"Africa/Conakry",
	"Africa/Dakar",
	"Africa/Dar_es_Salaam",
	"Africa/Djibouti",
	"Africa/Douala",
	"Africa/El_Aaiun",
	"Africa/Freetown",
	"Africa/Gaborone",
	"Africa/Harare",
	"Africa/Johannesburg",
	"Africa/Juba",
	"Africa/Kampala",
	"Africa/Khartoum",
	"Africa/Kigali",
	"Africa/Kinshasa",
	"Africa/Lagos",
	"Africa/Libreville",
	"Africa/Lome",
	"Africa/Luanda",
	"Africa/Lubumbashi",
	"Africa/Lusaka",
	"Africa/Malabo",
	"Africa/Maputo",
	"Africa/Maseru",
	"Africa/Mbabane",
	"Africa/Mogadishu",
	"Africa/Monrovia",
	"Africa/Nairobi",
	"Africa/Ndjamena",
	"Africa/Niamey",
	"Africa/Nouakchott",
	"Africa/Ouagadougou",
	"Africa/Porto-Novo",
	"Africa/Sao_Tome",
	"Africa/Timbuktu",
	"Africa/Tripoli",
	"Africa/Tunis",
	"Africa/Windhoek",
	"America/Adak",
	"America/Anchorage",
	"America/Anguilla",
	"America/Antigua",
	"America/Araguaina",
	"America/Argentina/Buenos_Aires",
	"America/Argentina/Catamarca",
	"America/Argentina/ComodRivadavia",
	"America/Argentina/Cordoba",
	"America/Argentina/Jujuy",
	"America/Argentina/La_Rioja",
	"America/Argentina/Mendoza",
	"America/Argentina/Rio_Gallegos",
	"America/Argentina/Salta",
	"America/Argentina/San_Juan",
	"America/Argentina/San_Luis",
	"America/Argentina/Tucuman",
	"America/Argentina/Ushuaia",
	"America/Aruba",
	"America/Asuncion",
	"America/Atikokan",
	"America/Atka",
	"America/Bahia",
	"America/Bahia_Banderas",
	"America/Barbados",
	"America/Belem",
	"America/Belize",
	"America/Blanc-Sablon",
	"America/Boa_Vista",
	"America/Bogota",
	"America/Boise",
	"America/Buenos_Aires",
	"America/Cambridge_Bay",
	"America/Campo_Grande",
	"America/Cancun",
	"America/Caracas",
	"America/Catamarca",
	"America/Cayenne",
	"America/Cayman",
	"America/Chicago",
	"America/Chihuahua",
	"America/Ciudad_Juarez",
	"America/Coral_Harbour",
	"America/Cordoba",
	"America/Costa_Rica",
	"America/Coyhaique",
	"America/Creston",
	"America/Cuiaba",
	"America/Curacao",
	"America/Danmarkshavn",
	"America/Dawson",
	"America/Dawson_Creek",
	"America/Denver",
	"America/Detroit",
	"America/Dominica",
	"America/Edmonton",
	"America/Eirunepe",
	"America/El_Salvador",
	"America/Ensenada",
	"America/Fort_Nelson",
	"America/Fort_Wayne",
	"America/Fortaleza",
	"America/Glace_Bay",
	"America/Godthab",
	"America/Goose_Bay",
	"America/Grand_Turk",
	"America/Grenada",
	"America/Guadeloupe",
	"America/Guatemala",
	"America/Guayaquil",
	"America/Guyana",
	"America/Halifax",
	"America/Havana",
	"America/Hermosillo",
	"America/Indiana/Indianapolis",
	"America/Indiana/Knox",
	"America/Indiana/Marengo",
	"America/Indiana/Petersburg",
	"America/Indiana/Tell_City",
	"America/Indiana/Vevay",
	"America/Indiana/Vincennes",
	"America/Indiana/Winamac",
	"America/Indianapolis",
	"America/Inuvik",
	"America/Iqaluit",
	"America/Jamaica",
	"America/Jujuy",
	"America/Juneau",
	"America/Kentucky/Louisville",
	"America/Kentucky/Monticello",
	"America/Knox_IN",
	"America/Kralendijk",
	"America/La_Paz",
	"America/Lima",
	"America/Los_Angeles",
	"America/Louisville",
	"America/Lower_Princes",
	"America/Maceio",
	"America/Managua",
	"America/Manaus",
	"America/Marigot",
	"America/Martinique",
	"America/Matamoros",
	"America/Mazatlan",
	"America/Mendoza",
	"America/Menominee",
	"America/Merida",
	"America/Metlakatla",
	"America/Mexico_City",
	"America/Miquelon",
	"America/Moncton",
	"America/Monterrey",
	"America/Montevideo",
	"America/Montreal",
	"America/Montserrat",
	"America/Nassau",
	"America/New_York",
	"America/Nipigon",
	"America/Nome",
	"America/Noronha",
	"America/North_Dakota/Beulah",
	"America/North_Dakota/Center",
	"America/North_Dakota/New_Salem",
	"America/Nuuk",
	"America/Ojinaga",
	"America/Panama",
	"America/Pangnirtung",
	"America/Paramaribo",
	"America/Phoenix",
	"America/Port-au-Prince",
	"America/Port_of_Spain",
	"America/Porto_Acre",
	"America/Porto_Velho",
	"America/Puerto_Rico",
	"America/Punta_Arenas",
	"America/Rainy_River",
	"America/Rankin_Inlet",
	"America/Recife",
	"America/Regina",
	"America/Resolute",
	"America/Rio_Branco",
	"America/Rosario",
	"America/Santa_Isabel",
	"America/Santarem",
	"America/Santiago",
	"America/Santo_Domingo",
	"America/Sao_Paulo",
	"America/Scoresbysund",
	"America/Shiprock",
	"America/Sitka",
	"America/St_Barthelemy",
	"America/St_Johns",
	"America/St_Kitts",
	"America/St_Lucia",
	"America/St_Thomas",
	"America/St_Vincent",
	"America/Swift_Current",
	"America/Tegucigalpa",
	"America/Thule",
	"America/Thunder_Bay",
	"America/Tijuana",
	"America/Toronto",
	"America/Tortola",
	"America/Vancouver",
	"America/Virgin",
	"America/Whitehorse",
	"America/Winnipeg",
	"America/Yakutat",
	"America/Yellowknife",
	"Antarctica/Casey",
	"Antarctica/Davis",
	"Antarctica/DumontDUrville",
	"Antarctica/Macquarie",
	"Antarctica/Mawson",
	"Antarctica/McMurdo",
	"Antarctica/Palmer",
	"Antarctica/Rothera",
	"Antarctica/South_Pole",
	"Antarctica/Syowa",
	"Antarctica/Troll",
	"Antarctica/Vostok",
	"Arctic/Longyearbyen",
	"Asia/Aden",
	"Asia/Almaty",
	"Asia/Amman",
	"Asia/Anadyr",
	"Asia/Aqtau",
	"Asia/Aqtobe",
	"Asia/Ashgabat",
	"Asia/Ashkhabad",
	"Asia/Atyrau",
	"Asia/Baghdad",
	"Asia/Bahrain",
	"Asia/Baku",
	"Asia/Bangkok",
	"Asia/Barnaul",
	"Asia/Beirut",
	"Asia/Bishkek",
	"Asia/Brunei",
	"Asia/Calcutta",
	"Asia/Chita",
	"Asia/Choibalsan",
	"Asia/Chongqing",
	"Asia/Chungking",
	"Asia/Colombo",
	"Asia/Dacca",
	"Asia/Damascus",
	"Asia/Dhaka",
	"Asia/Dili",
	"Asia/Dubai",
	"Asia/Dushanbe",
	"Asia/Famagusta",
	"Asia/Gaza",
	"Asia/Harbin",
	"Asia/Hebron",
	"Asia/Ho_Chi_Minh",
	"Asia/Hong_Kong",
	"Asia/Hovd",
	"Asia/Irkutsk",
	"Asia/Istanbul",
	"Asia/Jakarta",
	"Asia/Jayapura",
	"Asia/Jerusalem",
	"Asia/Kabul",
	"Asia/Kamchatka",
	"Asia/Karachi",
	"Asia/Kashgar",
	"Asia/Kathmandu",
	"Asia/Katmandu",
	"Asia/Khandyga",
	"Asia/Kolkata",
	"Asia/Krasnoyarsk",
	"Asia/Kuala_Lumpur",
	"Asia/Kuching",
	"Asia/Kuwait",
	"Asia/Macao",
	"Asia/Macau",
	"Asia/Magadan",
	"Asia/Makassar",
	"Asia/Manila",
	"Asia/Muscat",
	"Asia/Nicosia",
	"Asia/Novokuznetsk",
	"Asia/Novosibirsk",
	"Asia/Omsk",
	"Asia/Oral",
	"Asia/Phnom_Penh",
	"Asia/Pontianak",
	"Asia/Pyongyang",
	"Asia/Qatar",
	"Asia/Qostanay",
	"Asia/Qyzylorda",
	"Asia/Rangoon",
	"Asia/Riyadh",
	"Asia/Saigon",
	"Asia/Sakhalin",
	"Asia/Samarkand",
	"Asia/Seoul",
	"Asia/Shanghai",
	"Asia/Singapore",
	"Asia/Srednekolymsk",
	"Asia/Taipei",
	"Asia/Tashkent",
	"Asia/Tbilisi",
	"Asia/Tehran",
	"Asia/Tel_Aviv",
	"Asia/Thimbu",
	"Asia/Thimphu",
	"Asia/Tokyo",
	"Asia/Tomsk",
	"Asia/Ujung_Pandang",
	"Asia/Ulaanbaatar",
	"Asia/Ulan_Bator",
	"Asia/Urumqi",
	"Asia/Ust-Nera",
	"Asia/Vientiane",
	"Asia/Vladivostok",
	"Asia/Yakutsk",
	"Asia/Yangon",
	"Asia/Yekaterinburg",
	"Asia/Yerevan",
	"Atlantic/Azores",
	"Atlantic/Bermuda",
	"Atlantic/Canary",
	"Atlantic/Cape_Verde",
	"Atlantic/Faeroe",
	"Atlantic/Faroe",
	"Atlantic/Jan_Mayen",
	"Atlantic/Madeira",
	"Atlantic/Reykjavik",
	"Atlantic/South_Georgia",
	"Atlantic/St_Helena",
	"Atlantic/Stanley",
	"Australia/ACT",
	"Australia/Adelaide",
	"Australia/Brisbane",
	"Australia/Broken_Hill",
	"Australia/Canberra",
	"Australia/Currie",
	"Australia/Darwin",
	"Australia/Eucla",
	"Australia/Hobart",
	"Australia/LHI",
	"Australia/Lindeman",
	"Australia/Lord_Howe",
	"Australia/Melbourne",
	"Australia/NSW",
	"Australia/North",
	"Australia/Perth",
	"Australia/Queensland",
	"Australia/South",
	"Australia/Sydney",
	"Australia/Tasmania",
	"Australia/Victoria",
	"Australia/West",
	"Australia/Yancowinna",
	"Brazil/Acre",
	"Brazil/DeNoronha",
	"Brazil/East",
	"Brazil/West",
	"CET",
	"CST6CDT",
	"Canada/Atlantic",
	"Canada/Central",
	"Canada/Eastern",
	"Canada/Mountain",
	"Canada/Newfoundland",
	"Canada/Pacific",
	"Canada/Saskatchewan",
	"Canada/Yukon",
	"Chile/Continental",
	"Chile/EasterIsland",
	"Cuba",
	"EET",
	"EST",
	"EST5EDT",
	"Egypt",
	"Eire",
	"Etc/GMT",
	"Etc/GMT+0",
	"Etc/GMT+1",
	"Etc/GMT+10",
	"Etc/GMT+11",
	"Etc/GMT+12",
	"Etc/GMT+2",
	"Etc/GMT+3",
	"Etc/GMT+4",
	"Etc/GMT+5",
	"Etc/GMT+6",
	"Etc/GMT+7",
	"Etc/GMT+8",
	"Etc/GMT+9",
	"Etc/GMT-0",
	"Etc/GMT-1",
	"Etc/GMT-10",
	"Etc/GMT-11",
	"Etc/GMT-12",
	"Etc/GMT-13",
	"Etc/GMT-14",
	"Etc/GMT-2",
	"Etc/GMT-3",
	"Etc/GMT-4",
	"Etc/GMT-5",
	"Etc/GMT-6",
	"Etc/GMT-7",
	"Etc/GMT-8",
	"Etc/GMT-9",
	"Etc/GMT0",
	"Etc/Greenwich",
	"Etc/UCT",
	"Etc/UTC",
	"Etc/Universal",
	"Etc/Zulu",
	"Europe/Amsterdam",
	"Europe/Andorra",
	"Europe/Astrakhan",
	"Europe/Athens",
	"Europe/Belfast",
	"Europe/Belgrade",
	"Europe/Berlin",
	"Europe/Bratislava",
	"Europe/Brussels",
	"Europe/Bucharest",
	"Europe/Budapest",
	"Europe/Busingen",
	"Europe/Chisinau",
	"Europe/Copenhagen",
	"Europe/Dublin",
	"Europe/Gibraltar",
	"Europe/Guernsey",
	"Europe/Helsinki",
	"Europe/Isle_of_Man",
	"Europe/Istanbul",
	"Europe/Jersey",
	"Europe/Kaliningrad",
	"Europe/Kiev",
	"Europe/Kirov",
	"Europe/Kyiv",
	"Europe/Lisbon",
	"Europe/Ljubljana",
	"Europe/London",
	"Europe/Luxembourg",
	"Europe/Madrid",
	"Europe/Malta",
	"Europe/Mariehamn",
	"Europe/Minsk",
	"Europe/Monaco",
	"Europe/Moscow",
	"Europe/Nicosia",
	"Europe/Oslo",
	"Europe/Paris",
	"Europe/Podgorica",
	"Europe/Prague",
	"Europe/Riga",
	"Europe/Rome",
	"Europe/Samara",
	"Europe/San_Marino",
	"Europe/Sarajevo",
	"Europe/Saratov",
	"Europe/Simferopol",
	"Europe/Skopje",
	"Europe/Sofia",
	"Europe/Stockholm",
	"Europe/Tallinn",
	"Europe/Tirane",
	"Europe/Tiraspol",
	"Europe/Ulyanovsk",
	"Europe/Uzhgorod",
	"Europe/Vaduz",
	"Europe/Vatican",
	"Europe/Vienna",
	"Europe/Vilnius",
	"Europe/Volgograd",
	"Europe/Warsaw",
	"Europe/Zagreb",
	"Europe/Zaporozhye",
	"Europe/Zurich",
	"Factory",
	"GB",
	"GB-Eire",
	"GMT",
	"GMT+0",
	"GMT-0",
	"GMT0",
	"Greenwich",
	"HST",
	"Hongkong",
	"Iceland",
	"Indian/Antananarivo",
	"Indian/Chagos",
	"Indian/Christmas",
	"Indian/Cocos",
	"Indian/Comoro",
	"Indian/Kerguelen",
	"Indian/Mahe",
	"Indian/Maldives",
	"Indian/Mauritius",
	"Indian/Mayotte",
	"Indian/Reunion",
	"Iran",
	"Israel",
	"Jamaica",
	"Japan",
	"Kwajalein",
	"Libya",
	"MET",
	"MST",
	"MST7MDT",
	"Mexico/BajaNorte",
	"Mexico/BajaSur",
	"Mexico/General",
	"NZ",
	"NZ-CHAT",
	"Navajo",
	"PRC",
	"PST8PDT",
	"Pacific/Apia",
	"Pacific/Auckland",
	"Pacific/Bougainville",
	"Pacific/Chatham",
	"Pacific/Chuuk",
	"Pacific/Easter",
	"Pacific/Efate",
	"Pacific/Enderbury",
	"Pacific/Fakaofo",
	"Pacific/Fiji",
	"Pacific/Funafuti",
	"Pacific/Galapagos",
	"Pacific/Gambier",
	"Pacific/Guadalcanal",
	"Pacific/Guam",
	"Pacific/Honolulu",
	"Pacific/Johnston",
	"Pacific/Kanton",
	"Pacific/Kiritimati",
	"Pacific/Kosrae",
	"Pacific/Kwajalein",
	"Pacific/Majuro",
	"Pacific/Marquesas",
	"Pacific/Midway",
	"Pacific/Nauru",
	"Pacific/Niue",
	"Pacific/Norfolk",
	"Pacific/Noumea",
	"Pacific/Pago_Pago",
	"Pacific/Palau",
	"Pacific/Pitcairn",
	"Pacific/Pohnpei",
	"Pacific/Ponape",
	"Pacific/Port_Moresby",
	"Pacific/Rarotonga",
	"Pacific/Saipan",
	"Pacific/Samoa",
	"Pacific/Tahiti",
	"Pacific/Tarawa",
	"Pacific/Tongatapu",
	"Pacific/Truk",
	"Pacific/Wake",
	"Pacific/Wallis",
	"Pacific/Yap",
	"Poland",
	"Portugal",
	"ROC",
	"ROK",
	"Singapore",
	"Turkey",
	"UCT",
	"US/Alaska",
	"US/Aleutian",
	"US/Arizona",
	"US/Central",
	"US/East-Indiana",
	"US/Eastern",
	"US/Hawaii",
	"US/Indiana-Starke",
	"US/Michigan",
	"US/Mountain",
	"US/Pacific",
	"US/Samoa",
	"UTC",
	"Universal",
	"W-SU",
	"WET",
	"Zulu"
]);
// src/jscalendar/types.ts
var IdSchema = /* @__PURE__ */ pipe(/* @__PURE__ */ string(), /* @__PURE__ */ regex(/^[A-Za-z0-9_-]+$/, "Must be a string of one or more letters, digits, hyphens, and underscores."), /* @__PURE__ */ maxBytes(255, "Must be at most 255 octets."));
-Number.MAX_SAFE_INTEGER;
var UnsignedIntSchema = /* @__PURE__ */ pipe(/* @__PURE__ */ number(), /* @__PURE__ */ integer("Must be an integer."), /* @__PURE__ */ minValue(0, "Must be at least 0."), /* @__PURE__ */ maxValue(Number.MAX_SAFE_INTEGER, "Must be at most 2^53-1."));
var DATE_FULLYEAR = "[0-9]{4}";
var DATE_MONTH = "[0-9]{2}";
var DATE_MDAY = "[0-9]{2}";
var TIME_HOUR = "[0-9]{2}";
var TIME_MINUTE = "[0-9]{2}";
var TIME_SECOND = "[0-9]{2}";
var FULL_DATE = `(${DATE_FULLYEAR})-(${DATE_MONTH})-(${DATE_MDAY})`;
var PARTIAL_TIME = `(${TIME_HOUR}):(${TIME_MINUTE}):(${TIME_SECOND})`;
var UTC_DATE_TIME = new RegExp(`^${FULL_DATE}T${PARTIAL_TIME}Z$`);
var LOCAL_DATE_TIME = new RegExp(`^${FULL_DATE}T${PARTIAL_TIME}$`);
var isLeapYear = (year) => year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
var daysInMonth = (year, month) => month === 2 ? isLeapYear(year) ? 29 : 28 : [
	4,
	6,
	9,
	11
].includes(month) ? 30 : 31;
var hasValidDateTimeValues = (match, isUtc) => {
	const [year, month, day, hour, minute, second] = match.slice(1).map(Number);
	return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month) && hour <= 23 && minute <= 59 && second <= 60 && (!isUtc || second < 60 || day === daysInMonth(year, month) && hour === 23 && minute === 59);
};
var isDateTime = (pattern, isUtc) => (value) => {
	const match = pattern.exec(value);
	return match !== null && hasValidDateTimeValues(match, isUtc);
};
var UtcDateTimeSchema = /* @__PURE__ */ pipe(/* @__PURE__ */ string(), /* @__PURE__ */ regex(UTC_DATE_TIME, "Must be in the format YYYY-MM-DDTHH:MM:SSZ."), /* @__PURE__ */ check(isDateTime(UTC_DATE_TIME, true), "Must be an existing date and time."));
var LocalDateTimeSchema = /* @__PURE__ */ pipe(/* @__PURE__ */ string(), /* @__PURE__ */ regex(LOCAL_DATE_TIME, "Must be in the format YYYY-MM-DDTHH:MM:SS."), /* @__PURE__ */ check(isDateTime(LOCAL_DATE_TIME, false), "Must be an existing date and time."));
var DIGIT = "[0-9]";
var DUR_SECOND = `${DIGIT}+S`;
var DUR_MINUTE = `${DIGIT}+M(?:${DUR_SECOND})?`;
var DUR_TIME = `T(?:${`${DIGIT}+H(?:${DUR_MINUTE})?`}|${DUR_MINUTE}|${DUR_SECOND})`;
var DUR_DAY = `${DIGIT}+D`;
var DUR_CAL = `(?:${`${DIGIT}+W`}(?:${DUR_DAY})?|${DUR_DAY})`;
var DURATION = new RegExp(`^P(?:${DUR_CAL}(?:${DUR_TIME})?|${DUR_TIME})$`);
var DurationSchema = /* @__PURE__ */ pipe(/* @__PURE__ */ string(), /* @__PURE__ */ regex(DURATION, "Must be an ISO 8601 duration such as P1DT2H30M."));
var TimeZoneIdSchema = /* @__PURE__ */ pipe(/* @__PURE__ */ string(), /* @__PURE__ */ check((value) => TIME_ZONE_NAMES.has(value), "Must be a name in the IANA Time Zone Database."));
var ALPHANUM = "[A-Za-z0-9]";
var LABELTEXT = `(?:${ALPHANUM}|-)+`;
var PNUM = `${DIGIT}+(?:\\.${DIGIT}+)?`;
var NUM = `-?${PNUM}`;
var PVALUE = `${`(?:[\\[\\]:&+\$]|${`(?:${ALPHANUM}|[-_.!~*'()])`}|%[0-9A-Fa-f]{2})`}+`;
var GEO_PATH = `${`(${NUM}),(${NUM})(?:,${NUM})?`}${`(?:${`;crs=(${LABELTEXT})`})?(?:${`;u=${PNUM}`})?(?:${`;${`(?!(?:crs|u)(?:=|;|$))${LABELTEXT}`}(?:=${PVALUE})?`})*`}`;
var GEO_URI = new RegExp(`^geo:${GEO_PATH}$`, "i");
var LATITUDE = /^-?[0-9]{1,2}(?:\.[0-9]+)?$/;
var LONGITUDE = /^-?[0-9]{1,3}(?:\.[0-9]+)?$/;
var matchGeoUri = (value) => {
	const match = GEO_URI.exec(value);
	if (match === null) return;
	const [, latitude, longitude, crs] = match;
	return {
		latitude,
		longitude,
		crs
	};
};
var isWgs84 = (crs) => crs === void 0 || crs.toLowerCase() === "wgs84";
var isWithinWgs84 = ({ latitude, longitude }) => LATITUDE.test(latitude) && Math.abs(Number(latitude)) <= 90 && LONGITUDE.test(longitude) && Math.abs(Number(longitude)) <= 180;
var isValidGeoUri = (value) => {
	const parts = matchGeoUri(value);
	return parts !== void 0 && (!isWgs84(parts.crs) || isWithinWgs84(parts));
};
var parseGeoUri = (value) => {
	const parts = matchGeoUri(value);
	return parts !== void 0 && isWgs84(parts.crs) && isWithinWgs84(parts) ? {
		latitude: Number(parts.latitude),
		longitude: Number(parts.longitude)
	} : void 0;
};
var GeoUriSchema = /* @__PURE__ */ pipe(/* @__PURE__ */ string(), /* @__PURE__ */ check(isValidGeoUri, "Must be a geo URI in the format geo:latitude,longitude."));
// src/jscalendar/map.ts
var isNonArrayObject$1 = (input) => typeof input === "object" && input !== null && !Array.isArray(input);
var objectOnly = () => /* @__PURE__ */ custom(isNonArrayObject$1, "Must be an object.");
var mapOf = (key, value) => /* @__PURE__ */ pipe(/* @__PURE__ */ custom(isNonArrayObject$1, "Must be an object whose keys and values each satisfy their conditions."), /* @__PURE__ */ rawCheck(({ dataset, addIssue }) => {
	if (!dataset.typed) return;
	const input = dataset.value;
	for (const [k, entry] of Object.entries(input)) {
		const item = {
			type: "object",
			origin: "key",
			input,
			key: k,
			value: entry
		};
		const keyResult = /* @__PURE__ */ safeParse(key, k);
		for (const issue of keyResult.issues ?? []) addIssue({
			message: issue.message,
			input: issue.input,
			expected: issue.expected ?? void 0,
			received: issue.received,
			path: [item]
		});
		const valueResult = /* @__PURE__ */ safeParse(value, entry);
		for (const issue of valueResult.issues ?? []) addIssue({
			message: issue.message,
			input: issue.input,
			expected: issue.expected ?? void 0,
			received: issue.received,
			path: [{
				...item,
				origin: "value"
			}, ...issue.path ?? []]
		});
	}
}));
var booleanSet = (key = /* @__PURE__ */ string()) => mapOf(key, /* @__PURE__ */ literal(true, "Must be true."));
var idMap = (value) => mapOf(IdSchema, value);
var stringMap = (value) => mapOf(/* @__PURE__ */ string(), value);
var LinkSchema = /* @__PURE__ */ pipe(objectOnly(), /* @__PURE__ */ looseObject({
	"@type": /* @__PURE__ */ optional(/* @__PURE__ */ literal("Link", "Must be \"Link\".")),
	href: /* @__PURE__ */ pipe(/* @__PURE__ */ string(), /* @__PURE__ */ regex(/^[A-Za-z][A-Za-z0-9+.-]*:/, "Must be a URI starting with a scheme.")),
	contentType: /* @__PURE__ */ optional(/* @__PURE__ */ string()),
	size: /* @__PURE__ */ optional(UnsignedIntSchema),
	rel: /* @__PURE__ */ optional(/* @__PURE__ */ string()),
	display: /* @__PURE__ */ optional(booleanSet()),
	title: /* @__PURE__ */ optional(/* @__PURE__ */ string())
}), /* @__PURE__ */ forward(/* @__PURE__ */ check((link) => link.display === void 0 || link.rel === "icon", "Must have \"rel\" equal to \"icon\"."), ["display"]));
// src/jscalendar/locationTypes.ts
var LOCATION_TYPES = /* @__PURE__ */ new Set([
	"aircraft",
	"airport",
	"arena",
	"automobile",
	"bank",
	"bar",
	"bicycle",
	"bus",
	"bus-station",
	"cafe",
	"campground",
	"care-facility",
	"classroom",
	"club",
	"construction",
	"convention-center",
	"detached-unit",
	"fire-station",
	"government",
	"hospital",
	"hotel",
	"industrial",
	"landmark-address",
	"library",
	"motorcycle",
	"municipal-garage",
	"museum",
	"office",
	"other",
	"outdoors",
	"parking",
	"phone-box",
	"place-of-worship",
	"post-office",
	"prison",
	"public",
	"public-transport",
	"residence",
	"restaurant",
	"school",
	"shopping-area",
	"stadium",
	"store",
	"street",
	"theater",
	"toll-booth",
	"town-hall",
	"train",
	"train-station",
	"truck",
	"underway",
	"unknown",
	"utilitybox",
	"warehouse",
	"waste-transfer-facility",
	"water",
	"water-facility",
	"watercraft",
	"youth-camp"
]);
// src/jscalendar/location.ts
var LocationSchema = /* @__PURE__ */ pipe(objectOnly(), /* @__PURE__ */ check((location) => Object.keys(location).some((key) => key !== "@type"), "Must have at least one property other than \"@type\"."), /* @__PURE__ */ looseObject({
	"@type": /* @__PURE__ */ optional(/* @__PURE__ */ literal("Location", "Must be \"Location\".")),
	name: /* @__PURE__ */ optional(/* @__PURE__ */ string()),
	locationTypes: /* @__PURE__ */ optional(booleanSet(/* @__PURE__ */ pipe(/* @__PURE__ */ string(), /* @__PURE__ */ check((key) => LOCATION_TYPES.has(key), "Must be a token registered in the IANA Location Types Registry.")))),
	coordinates: /* @__PURE__ */ optional(GeoUriSchema),
	links: /* @__PURE__ */ optional(/* @__PURE__ */ pipe(idMap(LinkSchema), /* @__PURE__ */ check((links) => Object.keys(links).length > 0, "Must be one or more Links, or omitted.")))
}));
// src/jscalendar/relation.ts
var RelationSchema = /* @__PURE__ */ pipe(objectOnly(), /* @__PURE__ */ looseObject({
	"@type": /* @__PURE__ */ optional(/* @__PURE__ */ literal("Relation", "Must be \"Relation\".")),
	relation: /* @__PURE__ */ optional(booleanSet())
}));
// src/jscalendar/event.ts
var hasNamedLocation = ({ mainLocationId, locations }) => {
	if (mainLocationId === void 0) return true;
	const main = locations !== void 0 && Object.hasOwn(locations, mainLocationId) ? locations[mainLocationId] : void 0;
	return main !== void 0 && typeof main.name === "string";
};
var hasTimeZoneForEnd = ({ endTimeZone, timeZone }) => endTimeZone === void 0 || timeZone !== void 0;
var hasStartOrMethod = ({ start, method }) => start !== void 0 || method !== void 0;
var MAIN_LOCATION_MESSAGE = "Must match a key in \"locations\" whose Location has \"name\".";
var END_TIME_ZONE_MESSAGE = "Must not be set unless \"timeZone\" is set.";
var START_MESSAGE = "Must be set unless \"method\" is set.";
var eventEntries = {
	"@type": /* @__PURE__ */ literal("Event", "Must be \"Event\"."),
	uid: /* @__PURE__ */ string(),
	updated: UtcDateTimeSchema,
	created: /* @__PURE__ */ optional(UtcDateTimeSchema),
	sequence: /* @__PURE__ */ optional(UnsignedIntSchema),
	relatedTo: /* @__PURE__ */ optional(stringMap(RelationSchema)),
	title: /* @__PURE__ */ optional(/* @__PURE__ */ string()),
	description: /* @__PURE__ */ optional(/* @__PURE__ */ string()),
	descriptionContentType: /* @__PURE__ */ optional(/* @__PURE__ */ string()),
	showWithoutTime: /* @__PURE__ */ optional(/* @__PURE__ */ boolean()),
	locations: /* @__PURE__ */ optional(idMap(LocationSchema)),
	mainLocationId: /* @__PURE__ */ optional(IdSchema),
	links: /* @__PURE__ */ optional(idMap(LinkSchema)),
	keywords: /* @__PURE__ */ optional(booleanSet()),
	categories: /* @__PURE__ */ optional(booleanSet()),
	start: /* @__PURE__ */ optional(LocalDateTimeSchema),
	timeZone: /* @__PURE__ */ optional(TimeZoneIdSchema),
	duration: /* @__PURE__ */ optional(DurationSchema),
	endTimeZone: /* @__PURE__ */ optional(TimeZoneIdSchema),
	method: /* @__PURE__ */ optional(/* @__PURE__ */ string())
};
({ ...eventEntries });
var GroupEntryEventSchema = /* @__PURE__ */ pipe(objectOnly(), /* @__PURE__ */ looseObject({
	...eventEntries,
	version: /* @__PURE__ */ exactOptional(/* @__PURE__ */ never("Must not set \"version\" in an entry of a Group."))
}), /* @__PURE__ */ forward(/* @__PURE__ */ partialCheck([["mainLocationId"], ["locations"]], hasNamedLocation, MAIN_LOCATION_MESSAGE), ["mainLocationId"]), /* @__PURE__ */ forward(/* @__PURE__ */ partialCheck([["endTimeZone"], ["timeZone"]], hasTimeZoneForEnd, END_TIME_ZONE_MESSAGE), ["endTimeZone"]), /* @__PURE__ */ forward(/* @__PURE__ */ partialCheck([["start"], ["method"]], hasStartOrMethod, START_MESSAGE), ["start"]));
var groupProperties = {
	"@type": /* @__PURE__ */ literal("Group", "Must be \"Group\"."),
	version: /* @__PURE__ */ literal("2.0", "Must be \"2.0\"."),
	uid: /* @__PURE__ */ optional(/* @__PURE__ */ string()),
	updated: /* @__PURE__ */ optional(UtcDateTimeSchema),
	created: /* @__PURE__ */ optional(UtcDateTimeSchema),
	title: /* @__PURE__ */ optional(/* @__PURE__ */ string()),
	description: /* @__PURE__ */ optional(/* @__PURE__ */ string()),
	descriptionContentType: /* @__PURE__ */ optional(/* @__PURE__ */ string()),
	links: /* @__PURE__ */ optional(idMap(LinkSchema)),
	keywords: /* @__PURE__ */ optional(booleanSet()),
	categories: /* @__PURE__ */ optional(booleanSet())
};
({ ...groupProperties });
// src/itinerary/event.ts
var KINDS = [
	"move",
	"stay",
	"checkpoint",
	"day",
	"task"
];
var DATE_ONLY_KINDS = ["day", "task"];
var DATE_ONLY_DURATION = /^P([0-9]*[1-9][0-9]*)([DW])$/;
var TIME_OF_DAY = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
var isDateOnly = ({ showWithoutTime }) => showWithoutTime === true;
var kindsOf = (keywords) => keywords === void 0 ? [] : KINDS.filter((kind) => Object.hasOwn(keywords, kind));
var kindOf = ({ keywords }) => {
	const kinds = kindsOf(keywords);
	return kinds.length === 1 ? kinds[0] : void 0;
};
var isMultiDay = ({ duration }) => {
	const match = duration === void 0 ? null : DATE_ONLY_DURATION.exec(duration);
	return match !== null && (match[2] === "W" || Number(match[1]) >= 2);
};
var hasMidnightStart = (event) => !isDateOnly(event) || event.start === void 0 || event.start.endsWith("T00:00:00");
var hasDateOnlyDuration = (event) => !isDateOnly(event) || event.duration !== void 0 && DATE_ONLY_DURATION.test(event.duration);
var hasOneKind = ({ keywords }) => kindsOf(keywords).length === 1;
var hasDateOnlyKind = (event) => {
	const kind = kindOf(event);
	return !isDateOnly(event) || kind === void 0 || DATE_ONLY_KINDS.includes(kind);
};
var isDateOnlyIfDay = (event) => kindOf(event) !== "day" || isDateOnly(event);
var hasDayKindIfMultiDay = (event) => {
	const kind = kindOf(event);
	return !isDateOnly(event) || !isMultiDay(event) || kind === void 0 || kind === "day";
};
var isRangeIfMove = (event) => kindOf(event) !== "move" || event.duration !== void 0 && !isDateOnly(event);
var REQUIRED_MESSAGE$1 = "Must be set.";
var requiredEntry = () => /* @__PURE__ */ custom((input) => input !== void 0, REQUIRED_MESSAGE$1);
var isNotEmpty = (input) => input !== "";
var notSetMessage = (issue) => issue.path === void 0 ? "Must be an object." : REQUIRED_MESSAGE$1;
var TimeOfDaySchema = /* @__PURE__ */ pipe(/* @__PURE__ */ string("Must be a string."), /* @__PURE__ */ regex(TIME_OF_DAY, "Must be in the format HH:MM from 00:00 to 23:59."));
var itineraryEntries = /* @__PURE__ */ looseObject({
	uid: /* @__PURE__ */ pipe(requiredEntry(), /* @__PURE__ */ check(isNotEmpty, "Must not be empty.")),
	updated: requiredEntry(),
	title: /* @__PURE__ */ pipe(requiredEntry(), /* @__PURE__ */ check(isNotEmpty, "Must not be empty.")),
	start: requiredEntry(),
	timeZone: requiredEntry(),
	keywords: requiredEntry(),
	"ansanloms.org:cutoff": /* @__PURE__ */ optional(/* @__PURE__ */ object({
		time: TimeOfDaySchema,
		action: /* @__PURE__ */ string("Must be a string.")
	}, notSetMessage)),
	"ansanloms.org:deadline": /* @__PURE__ */ optional(TimeOfDaySchema),
	"ansanloms.org:proposed": /* @__PURE__ */ optional(/* @__PURE__ */ string("Must be a string."))
}, notSetMessage);
var isObjectInput = (input) => typeof input === "object" && input !== null && !Array.isArray(input);
var REQUIRED_BY_JSCALENDAR = ["uid", "updated"];
var PLACEHOLDERS = {
	uid: "",
	updated: "1970-01-01T00:00:00Z"
};
var fillMissing = (input) => {
	const filled = { ...input };
	for (const key of REQUIRED_BY_JSCALENDAR) if (!Object.hasOwn(filled, key)) filled[key] = PLACEHOLDERS[key];
	return filled;
};
var GroupEntryWithoutRequired = /* @__PURE__ */ pipe(/* @__PURE__ */ custom(isObjectInput), /* @__PURE__ */ transform(fillMissing), GroupEntryEventSchema);
var lenientForNonObject = /* @__PURE__ */ custom(() => true);
var ItineraryEventSchema = /* @__PURE__ */ pipe(/* @__PURE__ */ intersect([/* @__PURE__ */ lazy((input) => isObjectInput(input) ? GroupEntryWithoutRequired : GroupEntryEventSchema), /* @__PURE__ */ lazy((input) => isObjectInput(input) ? itineraryEntries : lenientForNonObject)]), /* @__PURE__ */ forward(/* @__PURE__ */ partialCheck([["showWithoutTime"], ["start"]], hasMidnightStart, "Must be at T00:00:00 when \"showWithoutTime\" is true."), ["start"]), /* @__PURE__ */ forward(/* @__PURE__ */ partialCheck([["showWithoutTime"], ["duration"]], hasDateOnlyDuration, "Must be PnD or PnW (n is 1 or more) when \"showWithoutTime\" is true."), ["duration"]), /* @__PURE__ */ forward(/* @__PURE__ */ partialCheck([["keywords"]], hasOneKind, `Must have exactly one of ${KINDS.join(", ")}.`), ["keywords"]), /* @__PURE__ */ forward(/* @__PURE__ */ partialCheck([["showWithoutTime"], ["keywords"]], hasDateOnlyKind, "Must be day or task when \"showWithoutTime\" is true."), ["keywords"]), /* @__PURE__ */ forward(/* @__PURE__ */ partialCheck([["showWithoutTime"], ["keywords"]], isDateOnlyIfDay, "Must set \"showWithoutTime\" to true when it has day."), ["keywords"]), /* @__PURE__ */ forward(/* @__PURE__ */ partialCheck([
	["showWithoutTime"],
	["keywords"],
	["duration"]
], hasDayKindIfMultiDay, "Must be day when it spans more than one day."), ["keywords"]), /* @__PURE__ */ forward(/* @__PURE__ */ partialCheck([
	["showWithoutTime"],
	["keywords"],
	["duration"]
], isRangeIfMove, "Must set \"duration\" and not set \"showWithoutTime\" to true when it has move."), ["keywords"]), /* @__PURE__ */ forward(/* @__PURE__ */ partialCheck([["showWithoutTime"], ["ansanloms.org:cutoff"]], (event) => !isDateOnly(event) || event["ansanloms.org:cutoff"] === void 0, "Must not be set when \"showWithoutTime\" is true."), ["ansanloms.org:cutoff"]), /* @__PURE__ */ forward(/* @__PURE__ */ partialCheck([["showWithoutTime"], ["ansanloms.org:deadline"]], (event) => !isDateOnly(event) || event["ansanloms.org:deadline"] === void 0, "Must not be set when \"showWithoutTime\" is true."), ["ansanloms.org:deadline"]));
// src/itinerary/group.ts
var REQUIRED_MESSAGE = "Must be set.";
var NOT_EMPTY_MESSAGE = "Must not be empty.";
var requiredString = () => /* @__PURE__ */ pipe(/* @__PURE__ */ custom((input) => input !== void 0, REQUIRED_MESSAGE), /* @__PURE__ */ string(), /* @__PURE__ */ check((input) => input !== "", NOT_EMPTY_MESSAGE));
var isNonArrayObject = (input) => typeof input === "object" && input !== null && !Array.isArray(input);
var crossEntryChecks = /* @__PURE__ */ rawCheck(({ dataset, addIssue }) => {
	const input = dataset.value;
	if (!Array.isArray(input)) return;
	const entries = input;
	const item = (index, entry) => ({
		type: "array",
		origin: "value",
		input: entries,
		key: index,
		value: entry
	});
	const seen = /* @__PURE__ */ new Set();
	const first = isNonArrayObject(entries[0]) ? entries[0].timeZone : void 0;
	entries.forEach((entry, index) => {
		if (!isNonArrayObject(entry)) return;
		const { uid, timeZone } = entry;
		if (typeof uid === "string") {
			if (seen.has(uid)) addIssue({
				message: "Must not be duplicated.",
				input: uid,
				path: [item(index, entry), {
					type: "object",
					origin: "value",
					input: entry,
					key: "uid",
					value: uid
				}]
			});
			seen.add(uid);
		}
		if (index > 0 && typeof first === "string" && typeof timeZone === "string" && timeZone !== first) addIssue({
			message: "Must be the same as \"timeZone\" of the first entry.",
			input: timeZone,
			path: [item(index, entry), {
				type: "object",
				origin: "value",
				input: entry,
				key: "timeZone",
				value: timeZone
			}]
		});
	});
});
var ItineraryGroupSchema = /* @__PURE__ */ pipe(objectOnly(), /* @__PURE__ */ looseObject({
	...groupProperties,
	uid: requiredString(),
	title: requiredString(),
	entries: /* @__PURE__ */ pipe(/* @__PURE__ */ array(ItineraryEventSchema, "Must be an array."), /* @__PURE__ */ minLength(1, NOT_EMPTY_MESSAGE), crossEntryChecks)
}, () => REQUIRED_MESSAGE));
// src/itinerary/item.ts
var timeOf = (event) => {
	const start = Temporal.PlainDateTime.from(event.start);
	if (event.showWithoutTime === true) {
		const { days, weeks } = Temporal.Duration.from(event.duration ?? "P1D");
		return {
			type: "date",
			start: start.toPlainDate(),
			end: start.toPlainDate().add({ days: days + weeks * 7 - 1 })
		};
	}
	return {
		type: "time",
		start,
		end: event.duration === void 0 ? void 0 : start.toZonedDateTime(event.timeZone).add(Temporal.Duration.from(event.duration)).toPlainDateTime()
	};
};
var locationOf = ({ locations, mainLocationId }) => {
	if (locations === void 0) return;
	const key = mainLocationId ?? Object.keys(locations)[0];
	const location = key === void 0 ? void 0 : locations[key];
	return location === void 0 ? void 0 : {
		name: location.name,
		position: location.coordinates === void 0 ? void 0 : parseGeoUri(location.coordinates)
	};
};
var isWebUrl = (href) => URL.canParse(href) && ["http:", "https:"].includes(new URL(href).protocol);
var linksOf = ({ links }) => Object.entries(links ?? {}).filter(([, link]) => isWebUrl(link.href)).map(([key, link]) => ({
	title: link.title === void 0 || link.title === "" ? key : link.title,
	href: new URL(link.href).href
}));
var toItineraryItem = (event) => ({
	uid: event.uid,
	title: event.title,
	kind: KINDS.filter((kind) => Object.hasOwn(event.keywords, kind))[0],
	time: timeOf(event),
	location: locationOf(event),
	links: linksOf(event)
});
var toItineraryItems = (group) => group.entries.map(toItineraryItem);
// src/itinerary/check.ts
var messageOf = (error) => error instanceof Error ? error.message : String(error);
var failure = (reason, messages) => ({
	type: "error",
	reason,
	messages
});
var pathOf = (issue) => (issue.path ?? []).reduce((text, item, index) => item.type === "array" ? `${text}[${String(item.key)}]` : `${text}${index === 0 ? "" : "."}${String(item.key)}`, "");
var describeIssue = (issue) => {
	const path = pathOf(issue);
	return path === "" ? issue.message : `${path}: ${issue.message}`;
};
var checkItinerary = (json) => {
	const parsed = /* @__PURE__ */ safeParse(ItineraryGroupSchema, json);
	if (!parsed.success) return failure("schema", parsed.issues.map(describeIssue));
	try {
		return {
			type: "ok",
			group: parsed.output,
			items: toItineraryItems(parsed.output)
		};
	} catch (error) {
		return failure("convert", [messageOf(error)]);
	}
};
// src/cli/validate.ts
var usage = [
	"使い方: node validate.mjs <file>...",
	"<file> は旅程の JSON ファイル。- を指定すると標準入力を読む。",
	"すべて通れば終了コード 0、通らないものがあれば 1、引数の誤りは 2。"
];
var isControl = (code) => code <= 31 || code >= 127 && code <= 159 || code === 1564 || code >= 8203 && code <= 8207 || code >= 8232 && code <= 8238 || code >= 8288 && code <= 8297 || code === 65279;
var escapeControls = (line) => Array.from(line, (char) => {
	const code = char.charCodeAt(0);
	return char.length === 1 && isControl(code) ? `\\u${code.toString(16).padStart(4, "0")}` : char;
}).join("");
var stripBom = (text) => text.startsWith("﻿") ? text.slice(1) : text;
var validate = (args, io) => {
	if (args.includes("--help")) return {
		code: 0,
		stdout: usage,
		stderr: []
	};
	if (typeof Temporal === "undefined") return {
		code: 2,
		stdout: [],
		stderr: ["この Node は Temporal に対応していません。Node 26 以上で実行してください。"]
	};
	const unknownOption = args.find((arg) => arg.startsWith("-") && arg !== "-");
	if (args.length === 0 || unknownOption !== void 0) return {
		code: 2,
		stdout: [],
		stderr: unknownOption === void 0 ? usage : [`未知のオプション: ${unknownOption}`, ...usage]
	};
	const stdout = [];
	const stderr = [];
	for (const arg of args) {
		const name = arg === "-" ? "<stdin>" : arg;
		let text;
		try {
			text = arg === "-" ? io.readStdin() : io.readFile(arg);
		} catch (error) {
			stderr.push(`${name}: 読み込めませんでした: ${messageOf(error)}`);
			continue;
		}
		let json;
		try {
			json = JSON.parse(stripBom(text));
		} catch (error) {
			stderr.push(`${name}: JSON として読み込めませんでした: ${messageOf(error)}`);
			continue;
		}
		const result = checkItinerary(json);
		if (result.type === "ok") {
			const count = result.group.entries.length;
			stdout.push(`ok: ${name} (Event ${count} 件)`);
		} else for (const message of result.messages) stderr.push(`${name}: ${message}`);
	}
	return {
		code: stderr.length === 0 ? 0 : 1,
		stdout,
		stderr
	};
};
var runValidate = (args, io) => {
	const result = validate(args, io);
	return {
		code: result.code,
		stdout: result.stdout.map(escapeControls),
		stderr: result.stderr.map(escapeControls)
	};
};
// src/cli/main.ts
var result = runValidate(process.argv.slice(2), {
	readFile: (path) => readFileSync(path, "utf8"),
	readStdin: () => readFileSync(0, "utf8")
});
for (const line of result.stdout) process.stdout.write(`${line}\n`);
for (const line of result.stderr) process.stderr.write(`${line}\n`);
process.exitCode = result.code;
