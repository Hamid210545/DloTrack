import { FormEvent, useEffect, useMemo, useState } from "react";

type ApiMeal = {
  idMeal: string;
  strMeal: string;
  strMealThumb: string;
  strCategory?: string;
  strArea?: string;
  strInstructions?: string;
  strYoutube?: string;
  strSource?: string;
  [key: string]: string | undefined;
};

type SearchMode = "name" | "ingredient";
type AppStatus = "idle" | "loading" | "error";

const API_BASE = "https://www.themealdb.com/api/json/v1/1";
const quickSearches = ["chicken", "pasta", "beef", "salmon", "rice"];

const buildIngredientList = (meal: ApiMeal) => {
  return Array.from({ length: 20 }, (_, index) => {
    const number = index + 1;
    const ingredient = meal[`strIngredient${number}`]?.trim();
    const measure = meal[`strMeasure${number}`]?.trim();

    if (!ingredient) {
      return null;
    }

    return measure ? `${measure} ${ingredient}` : ingredient;
  }).filter((item): item is string => Boolean(item));
};

const getMealDetails = async (id: string) => {
  const response = await fetch(`${API_BASE}/lookup.php?i=${encodeURIComponent(id)}`);
  const data = await response.json();
  return (data.meals?.[0] ?? null) as ApiMeal | null;
};

const searchMeals = async (query: string, mode: SearchMode) => {
  const endpoint =
    mode === "ingredient"
      ? `${API_BASE}/filter.php?i=${encodeURIComponent(query)}`
      : `${API_BASE}/search.php?s=${encodeURIComponent(query)}`;
  const response = await fetch(endpoint);
  const data = await response.json();
  return (data.meals ?? []) as ApiMeal[];
};

export default function App() {
  const [query, setQuery] = useState("chicken");
  const [mode, setMode] = useState<SearchMode>("ingredient");
  const [meals, setMeals] = useState<ApiMeal[]>([]);
  const [selectedMeal, setSelectedMeal] = useState<ApiMeal | null>(null);
  const [status, setStatus] = useState<AppStatus>("idle");
  const [detailStatus, setDetailStatus] = useState<AppStatus>("idle");
  const [message, setMessage] = useState("");

  const ingredients = useMemo(() => (selectedMeal ? buildIngredientList(selectedMeal) : []), [selectedMeal]);
  const instructionSteps = useMemo(
    () =>
      selectedMeal?.strInstructions
        ?.split(/\r?\n/)
        .map((step) => step.trim())
        .filter(Boolean) ?? [],
    [selectedMeal]
  );

  const runSearch = async (nextQuery = query, nextMode = mode) => {
    const cleanQuery = nextQuery.trim();

    if (!cleanQuery) {
      setMessage("Type a recipe name or ingredient to search.");
      setMeals([]);
      setSelectedMeal(null);
      return;
    }

    setStatus("loading");
    setMessage("");
    setMeals([]);

    try {
      const results = await searchMeals(cleanQuery, nextMode);
      setMeals(results);

      if (!results.length) {
        setSelectedMeal(null);
        setMessage(`No recipes found for "${cleanQuery}". Try another ingredient or meal name.`);
        return;
      }

      await openMeal(results[0].idMeal);
    } catch (error) {
      console.error(error);
      setSelectedMeal(null);
      setMessage("The recipe API could not be reached. Check your connection and try again.");
      setStatus("error");
      return;
    }

    setStatus("idle");
  };

  const openMeal = async (id: string) => {
    setDetailStatus("loading");

    try {
      const meal = await getMealDetails(id);
      setSelectedMeal(meal);
      setDetailStatus("idle");
    } catch (error) {
      console.error(error);
      setSelectedMeal(null);
      setDetailStatus("error");
      setMessage("Recipe details could not be loaded.");
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void runSearch();
  };

  const handleQuickSearch = (term: string) => {
    setQuery(term);
    setMode("ingredient");
    void runSearch(term, "ingredient");
  };

  useEffect(() => {
    void runSearch("chicken", "ingredient");
  }, []);

  return (
    <main className="recipe-app">
      <section className="search-section">
        <div className="search-copy">
          <p className="eyebrow">Recipe finder</p>
          <h1>Find meals for what you have in the kitchen.</h1>
          <p>
            Search live recipes from TheMealDB by ingredient or meal name, then open the full ingredient list and cooking
            steps.
          </p>
        </div>

        <form className="search-form" onSubmit={handleSubmit}>
          <div className="mode-switch" role="radiogroup" aria-label="Search mode">
            <label>
              <input type="radio" name="mode" checked={mode === "ingredient"} onChange={() => setMode("ingredient")} />
              <span>Ingredient</span>
            </label>
            <label>
              <input type="radio" name="mode" checked={mode === "name"} onChange={() => setMode("name")} />
              <span>Recipe name</span>
            </label>
          </div>

          <div className="search-field">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={mode === "ingredient" ? "Search chicken, rice, tomato..." : "Search Arrabiata, curry..."}
              aria-label="Search recipes"
            />
            <button type="submit" aria-label="Search recipes" disabled={status === "loading"}>
              {status === "loading" ? "..." : "Search"}
            </button>
          </div>

          <div className="quick-searches" aria-label="Popular ingredient searches">
            {quickSearches.map((term) => (
              <button key={term} type="button" onClick={() => handleQuickSearch(term)}>
                {term}
              </button>
            ))}
          </div>
        </form>
      </section>

      <section className="content-grid">
        <div className="results-panel" aria-live="polite">
          <div className="section-title">
            <p className="eyebrow">Results</p>
            <h2>{meals.length ? `${meals.length} meals found` : "Search results"}</h2>
          </div>

          {message ? <p className={`app-message ${status === "error" ? "error" : ""}`}>{message}</p> : null}

          <div className="meal-grid">
            {meals.map((meal) => (
              <button
                className={`meal-card ${selectedMeal?.idMeal === meal.idMeal ? "active" : ""}`}
                key={meal.idMeal}
                type="button"
                onClick={() => openMeal(meal.idMeal)}
              >
                <img src={meal.strMealThumb} alt={meal.strMeal} />
                <span>{meal.strMeal}</span>
              </button>
            ))}
          </div>
        </div>

        <aside className="recipe-panel">
          {detailStatus === "loading" ? <p className="empty-state">Loading recipe...</p> : null}

          {selectedMeal && detailStatus !== "loading" ? (
            <>
              <img className="recipe-image" src={selectedMeal.strMealThumb} alt={selectedMeal.strMeal} />
              <div className="recipe-heading">
                <p className="eyebrow">
                  {[selectedMeal.strArea, selectedMeal.strCategory].filter(Boolean).join(" / ") || "Meal details"}
                </p>
                <h2>{selectedMeal.strMeal}</h2>
              </div>

              <div className="recipe-links">
                {selectedMeal.strYoutube ? (
                  <a href={selectedMeal.strYoutube} target="_blank" rel="noreferrer">
                    Watch video
                  </a>
                ) : null}
                {selectedMeal.strSource ? (
                  <a href={selectedMeal.strSource} target="_blank" rel="noreferrer">
                    Source
                  </a>
                ) : null}
              </div>

              <div className="recipe-block">
                <h3>Ingredients</h3>
                <ul className="ingredient-list">
                  {ingredients.map((ingredient) => (
                    <li key={ingredient}>{ingredient}</li>
                  ))}
                </ul>
              </div>

              <div className="recipe-block">
                <h3>Instructions</h3>
                <ol className="instruction-list">
                  {(instructionSteps.length ? instructionSteps : [selectedMeal.strInstructions ?? ""]).map((step, index) => (
                    <li key={`${index}-${step}`}>{step}</li>
                  ))}
                </ol>
              </div>
            </>
          ) : null}

          {!selectedMeal && detailStatus !== "loading" ? (
            <p className="empty-state">Pick a recipe from the results to see ingredients and instructions.</p>
          ) : null}
        </aside>
      </section>
    </main>
  );
}
