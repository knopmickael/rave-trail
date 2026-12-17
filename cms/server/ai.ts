import { z } from 'zod';
import { effectSpecs, targets } from '../contracts.js';
import { abilitySchema, proposalSchema } from './schemas.js';
import { CmsError } from './repository.js';
import { cmsEnvironmentFile } from '../environment.js';

export const chatSchema = z.object({ messages: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().min(1).max(12000) }).strict()).min(1).max(24),
  ability: abilitySchema.nullable() }).strict();

export async function suggestAbility(input: z.infer<typeof chatSchema>) {
  const base = process.env.CMS_AI_BASE_URL;
  const model = process.env.CMS_AI_MODEL;
  if (!base || !model) throw new CmsError(503, `Configure CMS_AI_BASE_URL e CMS_AI_MODEL no ${cmsEnvironmentFile()}.`);
  const url = new URL(base);
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))) throw new CmsError(400, 'O provedor de IA deve usar HTTPS ou localhost.');
  const system = `Você é o assistente de autoria do JRPG Rave Trail. Responda em português com um objeto JSON, sem markdown, no formato:
{"message":"explicação da proposta ou pergunta de esclarecimento", "ability":null ou {"id":"slug", "name":"nome", "description":"texto fiel aos efeitos", "energyCost":0, "target":"self", "effects":[], "icon":"/media/abilities/guard.jpg"}, "engineExtension":null ou {"summary":"mecânica inédita", "reason":"por que não é representável", "suggestedConfig":"proposta de contrato e comportamento a implementar no motor, como texto"}}.
Alvos suportados: ${JSON.stringify(targets)}. Efeitos e seus campos/limites: ${JSON.stringify(effectSpecs)}.
Pode combinar efeitos compatíveis no mesmo alvo e criar setups novos usando este contrato. Ataque/dreno/sangramento/maldição/bloqueio/remoção de escudos: enemy ou all-enemies; cura/guarda/invulnerabilidade/bônus: ally/self/all-allies; revive: defeated-ally; energia/turno extra: team; concentration: self. Custo inteiro 0–100. Exatamente os campos indicados; não invente kind, target ou campos executáveis. Buff de ataque só vale a partir do próximo turno. Dreno cura o usuário pelo dano real. Guarda é redução fixa, não percentual. Guarda, invulnerabilidade e reflexão duram N turnos da equipe inimiga, inclusive extras, expirando ao encerrar o último; healPerTurn cura no fechamento de cada turno inimigo, inclusive antes de expirar, e é cancelado junto com o escudo. dispel-shields remove Guarda e Invulnerabilidade e cura vinculada, mas não outros efeitos. burn remove esses escudos e impede curas e novos buffs individuais; coletivos pulam os queimados. death-curse elimina o alvo ao fim de N turnos da equipe alvo, ignorando proteções; a morte do invocador cancela definitivamente, mesmo se ressuscitado. damage.energyDrain remove energia por alvo que perdeu HP, inclusive dano fatal; dano zero não drena. ability-block impede todas as habilidades; attack-block impede somente habilidades ofensivas, incluindo maldição. Efeitos são sequenciais e usam um único alvo comum.
Quando não houver representação fiel (ex.: alvo misto, condição específica, efeito passivo), devolva ability:null e engineExtension com um plano técnico; não simule a mecânica por uma habilidade diferente. Nunca execute código/SQL nem alegue ter alterado o motor. Pode pedir esclarecimentos com ambos null. Mantenha ID e imagem do rascunho quando existirem. Não aplique alterações automaticamente.
prevent-defeat: ally/self/all-allies; protege contra o próximo dano fatal direto, dreno ou sangramento, deixando 1 HP, sem acumular cargas. É consumido ao ativar, não expira por turnos e não é removido por dispel-shields.
shield-block: enemy/all-enemies; impede novos efeitos guard e invulnerable por N turnos da equipe alvo, inclusive extras. Não impede cura, bônus, benção ou reflexão. Habilidades coletivas de escudo pulam alvos bloqueados. Combine com dispel-shields para também remover escudos ativos.
damage-reflection: devolve o percentual do dano direto efetivamente recebido, sem absorver o golpe. O dano devolvido ignora Guarda e Invulnerabilidade do agressor, mas respeita prevent-defeat, não recebe bônus de ataque e não encadeia reflexões. Repelir dano dura 5 turnos inimigos.
cleanse-debuffs: ally/self/all-allies; remove sangramento, queimadura, congelamento, bloqueios de ataques/habilidades/escudos, concentração e maldições, preservando buffs. Pode ser aplicado em alvos queimados. Concentração profunda usa somente esse efeito, custa 25 e tem alvo ally (inclui o usuário); não bloqueia ações nem recupera energia.
drain aceita o campo opcional ignoreShields (booleano, padrão false): quando true, ignora Guarda, proteções coletivas e Invulnerabilidade sem removê-las, mas respeita prevent-defeat e reflexão. Drenar alma usa ignoreShields:true; Drenar existência mantém o comportamento normal.
Rascunho atual: ${JSON.stringify(input.ability)}`;
  let response: Response;
  try {
    response = await fetch(`${base.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...(process.env.CMS_AI_API_KEY ? { Authorization: `Bearer ${process.env.CMS_AI_API_KEY}` } : {}) },
      body: JSON.stringify({ model, messages: [{ role: 'system', content: system }, ...input.messages], response_format: { type: 'json_object' } }),
      signal: AbortSignal.timeout(90000), redirect: 'error',
    });
  } catch { throw new CmsError(502, 'Não foi possível consultar o modelo. Verifique o provedor e tente novamente.'); }
  if (!response.ok) throw new CmsError(502, `O provedor de IA respondeu HTTP ${response.status}. Verifique modelo, chave e cota.`);
  const body = await response.text();
  if (body.length > 200000) throw new CmsError(502, 'Resposta do modelo excedeu o limite.');
  try {
    const result = JSON.parse(body) as { choices?: { message?: { content?: string } }[] };
    const parsed = proposalSchema.parse(JSON.parse(result.choices?.[0]?.message?.content ?? ''));
    if (parsed.engineExtension && parsed.ability) throw new Error('Proposta ambígua.');
    return parsed;
  } catch { throw new CmsError(502, 'O modelo retornou uma configuração inválida ou incompatível com o motor. Refine a descrição e tente novamente.'); }
}
