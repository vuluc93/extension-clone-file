// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from 'vscode';
import * as path from "path";

// This method is called when your extension is activated
// Your extension is activated the very first time the command is executed

function capitalize(word: string): string {
if (!word) return word;
	return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

function toSnakeCase(words: string[]): string {
	return words.join("_").toLowerCase();
}
function toUpperSnakeCase(words: string[]): string {
	return words.join("_").toUpperCase();
}
function toKebabCase(words: string[]): string {
	return words.join("-").toLowerCase();
}
function toUpperKebabCase(words: string[]): string {
	return words.join("-").toUpperCase();
}
function toCamelCase(words: string[]): string {
	if (words.length === 1) return words[0].toLowerCase();
	return words[0].toLowerCase() + words.slice(1).map(capitalize).join("");
}
function toPascalCase(words: string[]): string {
	return words.map(capitalize).join("");
}
function toTitleCase(words: string[]): string {
	return words.map(capitalize).join(" ");
}
function toLowerSpace(words: string[]): string {
	return words.join(" ").toLowerCase();
}
function toUpperSpace(words: string[]): string {
	return words.join(" ").toUpperCase();
}
function toDotCase(words: string[]): string {
	return words.join(".").toLowerCase();
}
function toUpperDotCase(words: string[]): string {
	return words.join(".").toUpperCase();
}
function toSentenceCase(words: string[]): string {
	if (words.length === 0) return "";
	const first = capitalize(words[0]);
	const rest = words.slice(1).map(w => w.toLowerCase()).join(" ");
	return rest ? `${first} ${rest}` : first;
}

	/** splitWords: xử lý snake, kebab, dot, spaces, camelCase, PascalCase */
function splitWords(text: string): string[] {
	if (!text) return [];
	// thay các dấu _, -, . thành space; chừa nguyên spacing
	let s = text.replace(/[_\-.]+/g, " ").trim();
	// insert space giữa lower-uppercase (ví dụ "systemSetting" -> "system Setting")
	s = s.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
	// collapse multi-space -> single space, split
	return s.split(/\s+/).map(w => w.toLowerCase());
}

/**
 * Trả về một object { oldVariant: newVariant, ... }
 * Nếu số từ không khớp => trả về {}
 */
function buildReplaceMap(selectedText: string, replaceText: string): Record<string, string> {
	const fromWords = splitWords(selectedText);
	const toWords = splitWords(replaceText);

	if (fromWords.length !== toWords.length || fromWords.length === 0) {
		return {};
	}

	const map = new Map<string, string>();

	if (fromWords.length === 1) {
		// 1 từ: lower, Capitalized, UPPER
		map.set(fromWords[0].toLowerCase(), toWords[0].toLowerCase());
		map.set(capitalize(fromWords[0]), capitalize(toWords[0]));
		map.set(fromWords[0].toUpperCase(), toWords[0].toUpperCase());
		return Object.fromEntries(map);
	}

	// nhiều từ: thêm nhiều variant
	map.set(toSnakeCase(fromWords), toSnakeCase(toWords));
	map.set(toUpperSnakeCase(fromWords), toUpperSnakeCase(toWords));
	map.set(toKebabCase(fromWords), toKebabCase(toWords));
	map.set(toUpperKebabCase(fromWords), toUpperKebabCase(toWords));
	map.set(toCamelCase(fromWords), toCamelCase(toWords));
	map.set(toPascalCase(fromWords), toPascalCase(toWords));
	map.set(toTitleCase(fromWords), toTitleCase(toWords));
	map.set(toLowerSpace(fromWords), toLowerSpace(toWords));
	map.set(toUpperSpace(fromWords), toUpperSpace(toWords)); // <-- EXPORT DATA
	map.set(toDotCase(fromWords), toDotCase(toWords));
	map.set(toUpperDotCase(fromWords), toUpperDotCase(toWords));
	map.set(toSentenceCase(fromWords), toSentenceCase(toWords));

	// lọc trùng (Map đã đảm bảo), trả về object
	return Object.fromEntries(map);
}

function applyReplaceMap(content: string, map: Record<string, string>): string {
	const entries = Object.entries(map).sort((a, b) => b[0].length - a[0].length);
	for (const [key, value] of entries) {
		const regex = new RegExp(key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g");
		content = content.replace(regex, value);
	}
	return content;
}
	

export function activate(context: vscode.ExtensionContext) {
  const disposable = vscode.commands.registerCommand("extension.cloneWithReplace", async () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor) return;

    const doc = editor.document;
    const selection = editor.selection;
    const selectedText = doc.getText(selection).trim();

    if (!selectedText) {
      vscode.window.showErrorMessage("Please select text first.");
      return;
    }

    const filePath = doc.uri.fsPath;
    if (!filePath.includes(selectedText)) {
      vscode.window.showErrorMessage(`Selected text '${selectedText}' not found in file path.`);
      return;
    }

    const replaceText = await vscode.window.showInputBox({
      prompt: `Replace '${selectedText}' with:`
    });
    if (!replaceText) return;

    const map = buildReplaceMap(selectedText, replaceText);
    if (Object.keys(map).length === 0) {
      vscode.window.showErrorMessage("Selected and replace text don't map properly.");
      return;
    }

    // build new file path
    const newFilePath = filePath.replace(selectedText, replaceText);
    const newUri = vscode.Uri.file(newFilePath);

    // ensure folder exists
    const newFolder = path.dirname(newFilePath);
    await vscode.workspace.fs.createDirectory(vscode.Uri.file(newFolder));

    // read original content
    const contentBytes = await vscode.workspace.fs.readFile(doc.uri);
    const content = Buffer.from(contentBytes).toString("utf8");

    // apply replace
    const newContent = applyReplaceMap(content, map);

    // write new file
    await vscode.workspace.fs.writeFile(newUri, Buffer.from(newContent, "utf8"));

    // open new file
    const newDoc = await vscode.workspace.openTextDocument(newUri);
    await vscode.window.showTextDocument(newDoc);

    vscode.window.showInformationMessage(`Cloned file created: ${newFilePath}`);
  });

  context.subscriptions.push(disposable);
}

// This method is called when your extension is deactivated
export function deactivate() {}
