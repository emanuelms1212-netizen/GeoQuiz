/**
 * Dev-time validation utility for quiz content
 * Checks countries, trivia, landmarks for correctness
 */

export function validateCountries(countries) {
  const errors = []
  const warnings = []
  const ids = new Set()

  if (!Array.isArray(countries)) {
    errors.push('Countries must be an array')
    return { valid: false, errors, warnings }
  }

  for (let i = 0; i < countries.length; i++) {
    const c = countries[i]

    // Check required fields
    if (!c.id) errors.push(`Country[${i}]: missing 'id'`)
    if (!c.name) errors.push(`Country[${i}]: missing 'name'`)
    if (!c.capital) errors.push(`Country[${i}]: missing 'capital'`)
    if (!c.flag) errors.push(`Country[${i}]: missing 'flag'`)
    if (c.population === undefined) errors.push(`Country[${i}]: missing 'population'`)
    if (!c.continent) errors.push(`Country[${i}]: missing 'continent'`)
    if (c.numericCode === undefined) errors.push(`Country[${i}]: missing 'numericCode'`)
    if (c.tier === undefined) errors.push(`Country[${i}]: missing 'tier'`)

    // Check duplicates
    if (c.id && ids.has(c.id)) {
      errors.push(`Country[${i}]: duplicate id "${c.id}"`)
    }
    if (c.id) ids.add(c.id)

    // Warnings
    if (c.tier && ![1, 2].includes(c.tier)) {
      warnings.push(`Country[${i}]: unusual tier value: ${c.tier}`)
    }
    if (c.landmarks && !Array.isArray(c.landmarks)) {
      warnings.push(`Country[${i}]: landmarks should be an array`)
    }
    if (c.aliases && !Array.isArray(c.aliases)) {
      warnings.push(`Country[${i}]: aliases should be an array`)
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    count: countries.length
  }
}

export function validateTrivia(questions) {
  const errors = []
  const warnings = []
  const ids = new Set()

  if (!Array.isArray(questions)) {
    errors.push('Trivia must be an array')
    return { valid: false, errors, warnings }
  }

  for (let i = 0; i < questions.length; i++) {
    const q = questions[i]

    // Check required fields
    if (!q.id) errors.push(`Trivia[${i}]: missing 'id'`)
    if (!q.prompt && !q.q) errors.push(`Trivia[${i}]: missing 'prompt' or 'q'`)
    if (!q.answer && !q.a) errors.push(`Trivia[${i}]: missing 'answer' or 'a'`)
    if (!q.options && !q.opts) errors.push(`Trivia[${i}]: missing 'options' or 'opts'`)

    // Check answer is in options
    const prompt = q.prompt || q.q
    const answer = q.answer || q.a
    const options = q.options || q.opts || []

    if (answer && options && !options.includes(answer)) {
      errors.push(`Trivia[${i}]: answer "${answer}" not in options`)
    }

    // Check duplicates
    if (q.id && ids.has(q.id)) {
      errors.push(`Trivia[${i}]: duplicate id "${q.id}"`)
    }
    if (q.id) ids.add(q.id)

    // Warnings
    if (options && options.length < 2) {
      warnings.push(`Trivia[${i}]: fewer than 2 options`)
    }
    if (!q.difficulty) {
      warnings.push(`Trivia[${i}]: missing difficulty`)
    }
    if (!q.explanation) {
      warnings.push(`Trivia[${i}]: missing explanation`)
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    count: questions.length
  }
}

/**
 * Full validation of all content
 */
export async function validateAll() {
  try {
    const countriesRes = await fetch('/data/countries.json')
    const countries = countriesRes.ok ? await countriesRes.json() : []

    const easyRes = await fetch('/data/trivia/easy.json')
    const easy = easyRes.ok ? await easyRes.json() : []

    const mediumRes = await fetch('/data/trivia/medium.json')
    const medium = mediumRes.ok ? await mediumRes.json() : []

    const hardRes = await fetch('/data/trivia/hard.json')
    const hard = hardRes.ok ? await hardRes.json() : []

    const countryValidation = validateCountries(countries)
    const easyValidation = validateTrivia(easy)
    const mediumValidation = validateTrivia(medium)
    const hardValidation = validateTrivia(hard)

    const allValid =
      countryValidation.valid &&
      easyValidation.valid &&
      mediumValidation.valid &&
      hardValidation.valid

    return {
      valid: allValid,
      countries: countryValidation,
      trivia: {
        easy: easyValidation,
        medium: mediumValidation,
        hard: hardValidation
      }
    }
  } catch (error) {
    return {
      valid: false,
      error: error.message
    }
  }
}

/**
 * Auto-run validation in development
 */
if (process.env.NODE_ENV === 'development') {
  validateAll().then(result => {
    if (!result.valid) {
      console.error('❌ Content validation failed:', result)
    } else {
      console.log('✅ All content validated successfully')
      console.log(`   Countries: ${result.countries.count}`)
      console.log(`   Easy trivia: ${result.trivia.easy.count}`)
      console.log(`   Medium trivia: ${result.trivia.medium.count}`)
      console.log(`   Hard trivia: ${result.trivia.hard.count}`)
    }
  })
}
