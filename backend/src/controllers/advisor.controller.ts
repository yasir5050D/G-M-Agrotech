import { GoogleGenAI } from '@google/genai';
import { Request, Response } from 'express';
import { z } from 'zod';

const advisorInputSchema = z.object({
  crop: z.string().trim().max(120).optional(),
  targetPest: z.string().trim().max(160).optional(),
  chemicals: z.string().trim().max(240).optional(),
  applicationMethod: z.string().trim().max(160).optional(),
  acreage: z.union([z.string().trim().max(60), z.number()]).optional(),
});

export async function advise(req: Request, res: Response) {
  const parsedBody = advisorInputSchema.safeParse(req.body ?? {});
  if (!parsedBody.success) return res.status(400).json({ error: 'Invalid advisor parameters' });

  const { crop, targetPest, chemicals, applicationMethod, acreage } = parsedBody.data;
  const apiKey = process.env['GEMINI_API_KEY'];

  if (apiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const prompt = `You are a certified agricultural crop consultant and orchard spray specialist advising G&M Agrotech Solutions growers.
Analyze this orchard spray scenario:
- Target Crop: ${crop || 'Apple Orchards'}
- Problem / Target Pest / Disease / Need: ${targetPest || 'Apple scab, mites & powdery mildew'}
- Planned Chemical Product(s): ${chemicals || 'Mancozeb 75% WP or Horticultural Mineral Oil'}
- Application Method: ${applicationMethod || 'High-Pressure Tankey Sprayer (HTP 35 Bar, 250m Hose)'}
- Orchard Area: ${acreage ?? '10 Kanals'}

Provide concise, practical advice in JSON format with these exact keys:
{"recommendationSummary":"2-3 sentences direct summary for the grower and applicator","tankMixingOrder":["Step 1...","Step 2...","Step 3...","Step 4...","Step 5..."],"driftAndWeatherRules":"Key wind speed (MPH), droplet size, and temperature guidelines","reentryAndPreharvestSafety":"Typical REI (Re-Entry Interval) and safety notes","efficacyTips":["Actionable tip 1","Actionable tip 2","Actionable tip 3"]}
Respond strictly with valid JSON. No markdown fences.`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: { responseMimeType: 'application/json' },
      });
      const parsed = JSON.parse(response.text || '{}');
      return res.json({ success: true, data: parsed });
    } catch (err: unknown) {
      console.warn('Gemini API call failed, falling back to agricultural rule engine:', err);
    }
  }

  const fallback = {
    recommendationSummary: `For ${crop || 'Apple Orchards'} targeting ${targetPest || 'apple scab & canopy protection'}, calibrate the high-pressure HTP pump at 30-35 Bar with dual ceramic spray lances to ensure micro-droplets penetrate the upper canopy without leaf runoff.`,
    tankMixingOrder: [
      '1. Fill tankey to 50% capacity with clean water and engage hydraulic agitation',
      '2. Add Water Conditioner / pH buffer if spraying Mancozeb or Dodine in hard water',
      '3. Slurry and dissolve Wettable Powders (WP, WDG) like Captan 50% or Mancozeb 75% before pouring into tankey',
      '4. Add Suspension Concentrates (SC) & systemic fungicides (e.g. Hexaconazole, Dodine, Trifloxystrobin)',
      '5. Pour Horticultural Mineral Oil (HMO) or non-ionic spreader-stickers last, then fill tankey to the full 1,000L/1,500L mark under continuous agitation',
    ],
    driftAndWeatherRules: 'Operate when orchard wind is under 8 MPH. Spray in early calm morning (6 AM - 10 AM) to maximize leaf absorption and prevent rapid evaporation during high Delta-T (>8°C).',
    reentryAndPreharvestSafety: 'Observe a strict 24-hour Restricted Entry Interval (REI) for Mancozeb/Captan protective fungicides. Applicators must wear nitrile gauntlets, eye protection, and protective coveralls.',
    efficacyTips: [
      'Target top branch forks: Adjust ceramic gun nozzle to a narrow jet when aiming at 25-30 ft traditional tree tops.',
      'Check HTP pressure gauge regularly: Maintain 32-35 Bar at the pump to compensate for friction loss over 250m hose length.',
      'Keep the spray rig parked on the access lane and pull the high-pressure hose cleanly between orchard rows.',
    ],
  };

  return res.json({ success: true, data: fallback });
}
