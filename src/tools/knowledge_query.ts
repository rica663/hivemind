import * as path from 'node:path';
import fs from 'node:fs';
import { MEMORY_PALACE_DIR, KNOWLEDGE_DIR } from '../config/constants';

export enum QueryIntent {
    HISTORICAL_DECISION = 'historical_decision',
    CURRENT_FACT = 'current_fact',
    RECENT_PATTERN = 'recent_pattern',
    INCIDENT_LOOKUP = 'incident_lookup',
    TEST_REGRESSION_PATTERN = 'test_regression_pattern',
    REVIEW_GUIDANCE = 'review_guidance',
}

interface KnowledgeQueryArgs {
    query: string;
    intent?: QueryIntent | string;
}

/**
 * Knowledge Query tool: Acts as the main abstraction/router over MemPalace rooms.
 */
export async function executeKnowledgeQuery(args: KnowledgeQueryArgs, ctx: any, bridgeContext: any): Promise<string> {
    const { directory } = ctx;
    const { query, intent } = args;

    console.log(`[knowledge-query] Routing query: "${query}" with intent: ${intent || 'automated'}`);

    // Intent Model: Determine where to look
    let targetRoom = 'general';
    const effectiveIntent = intent || determineIntent(query);

    switch (effectiveIntent) {
        case QueryIntent.HISTORICAL_DECISION:
            targetRoom = 'decisions';
            break;
        case QueryIntent.INCIDENT_LOOKUP:
        case QueryIntent.TEST_REGRESSION_PATTERN:
            targetRoom = 'errors';
            break;
        case QueryIntent.CURRENT_FACT:
            targetRoom = 'mapping';
            break;
        case QueryIntent.RECENT_PATTERN:
        case QueryIntent.REVIEW_GUIDANCE:
            targetRoom = 'diary';
            break;
    }

    // Simulation of memory retrieval
    // In a real implementation, this would search the specific directory in .mempalace/
    const roomPath = path.join(directory, KNOWLEDGE_DIR, targetRoom);
    
    return JSON.stringify({
        intent: effectiveIntent,
        target_room: targetRoom,
        results: [], // Results would be populated here after file scanning or KG query
        summary: `Query routed to the "${targetRoom}" room based on ${effectiveIntent} intent.`,
        guidance: "Consult the Architect if more context is needed."
    }, null, 2);
}

function determineIntent(query: string): QueryIntent {
    const q = query.toLowerCase();
    if (q.includes('decision') || q.includes('why')) return QueryIntent.HISTORICAL_DECISION;
    if (q.includes('error') || q.includes('bug') || q.includes('incident')) return QueryIntent.INCIDENT_LOOKUP;
    if (q.includes('pattern') || q.includes('style')) return QueryIntent.RECENT_PATTERN;
    if (q.includes('regression') || q.includes('test')) return QueryIntent.TEST_REGRESSION_PATTERN;
    return QueryIntent.CURRENT_FACT;
}
