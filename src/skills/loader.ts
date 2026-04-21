
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class SkillLoader {
	private static mixinDir = path.resolve(__dirname, 'mixins');

	/**
	 * Loads specific skill mixins and concatenates them.
	 */
	static async loadSkills(skillIds: string[]): Promise<string> {
		if (skillIds.length === 0) return '';

		let combined = '\n\n### ADDITIONAL SKILLS ACTIVATED:\n';

		for (const id of skillIds) {
			const filePath = path.join(this.mixinDir, `${id}.md`);
			try {
				const content = await fs.readFile(filePath, 'utf-8');
				combined += `\n--- [Skill: ${id.toUpperCase()}] ---\n${content}\n`;
			} catch (error) {
				console.warn(`[SkillLoader] Could not load skill "${id}":`, error);
			}
		}

		return combined;
	}

	/**
	 * Augments a base instruction string with specific skills.
	 */
	static async augment(baseInstructions: string, skillIds: string[]): Promise<string> {
		const skillsContent = await this.loadSkills(skillIds);
		return baseInstructions + skillsContent;
	}
}
