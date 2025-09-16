// Acessando os elementos HTML
const navItems = document.querySelectorAll('.nav-item');
const contentSections = document.querySelectorAll('.content-section');
const formTransacao = document.getElementById('form-transacao');
const listaTransacoes = document.getElementById('lista-transacoes');
const saldoTotalEl = document.getElementById('saldo-total');
const receitaTotalEl = document.getElementById('receita-total');
const despesaTotalEl = document.getElementById('despesa-total');
const graficoDespesasCtx = document.getElementById('grafico-despesas').getContext('2d');
const graficoFluxoCaixaCtx = document.getElementById('grafico-fluxo-caixa').getContext('2d');
const iaInput = document.getElementById('ia-input');
const iaSendBtn = document.getElementById('enviar-ia-btn');
const chatMessages = document.getElementById('chat-messages');

// Elementos HTML para Relatórios e Limpeza
const filtroCategoriaSelect = document.getElementById('filtro-categoria');
const gerarRelatorioBtn = document.getElementById('gerar-relatorio-btn');
const relatorioContainer = document.getElementById('relatorio-container');
const limparTransacoesBtn = document.getElementById('limpar-transacoes-btn');

let transacoes = JSON.parse(localStorage.getItem('transacoes')) || [];
let graficoDespesas, graficoFluxoCaixa;

// --- Funções de Utilidade ---
function salvarDados() {
    localStorage.setItem('transacoes', JSON.stringify(transacoes));
}

function formatarValor(valor) {
    return `R$ ${valor.toFixed(2)}`;
}

// --- Funções de Renderização e Lógica Principal ---
function renderizarUI() {
    listaTransacoes.innerHTML = '';
    let receitaTotal = 0;
    let despesaTotal = 0;

    transacoes.forEach(transacao => {
        const li = document.createElement('li');
        const valorFormatado = formatarValor(transacao.valor);
        
        li.innerHTML = `
            <span>${transacao.descricao}</span>
            <span>${transacao.categoria}</span>
            <span class="${transacao.tipo === 'receita' ? 'valor-receita' : 'valor-despesa'}">${valorFormatado}</span>
        `;
        listaTransacoes.appendChild(li);

        if (transacao.tipo === 'receita') {
            receitaTotal += transacao.valor;
        } else {
            despesaTotal += transacao.valor;
        }
    });

    saldoTotalEl.textContent = formatarValor(receitaTotal - despesaTotal);
    receitaTotalEl.textContent = formatarValor(receitaTotal);
    despesaTotalEl.textContent = formatarValor(despesaTotal);

    renderizarGraficos();
}

function renderizarGraficos() {
    if (graficoDespesas) graficoDespesas.destroy();
    if (graficoFluxoCaixa) graficoFluxoCaixa.destroy();

    // Gráfico de Despesas por Categoria (Pie Chart)
    const gastosPorCategoria = {};
    transacoes.filter(t => t.tipo === 'despesa').forEach(t => {
        gastosPorCategoria[t.categoria] = (gastosPorCategoria[t.categoria] || 0) + t.valor;
    });

    graficoDespesas = new Chart(graficoDespesasCtx, {
        type: 'pie',
        data: {
            labels: Object.keys(gastosPorCategoria),
            datasets: [{
                data: Object.values(gastosPorCategoria),
                backgroundColor: ['#42a5f5', '#66bb6a', '#ef5350', '#ffeb3b', '#ab47bc'],
            }]
        }
    });

    // Gráfico de Fluxo de Caixa (Bar Chart)
    const receitaMensal = {};
    const despesaMensal = {};

    transacoes.forEach(t => {
        const mes = new Date().toLocaleString('pt-br', { month: 'short' });
        if (t.tipo === 'receita') {
            receitaMensal[mes] = (receitaMensal[mes] || 0) + t.valor;
        } else {
            despesaMensal[mes] = (despesaMensal[mes] || 0) + t.valor;
        }
    });

    graficoFluxoCaixa = new Chart(graficoFluxoCaixaCtx, {
        type: 'bar',
        data: {
            labels: Object.keys(receitaMensal),
            datasets: [{
                label: 'Receitas',
                data: Object.values(receitaMensal),
                backgroundColor: 'rgba(75, 192, 192, 0.8)',
            }, {
                label: 'Despesas',
                data: Object.values(despesaMensal),
                backgroundColor: 'rgba(255, 99, 132, 0.8)',
            }]
        }
    });
}

function adicionarTransacaoManual(e) {
    e.preventDefault();

    const descricao = document.getElementById('descricao').value;
    const valor = parseFloat(document.getElementById('valor').value);
    const tipo = document.getElementById('tipo').value;
    const categoria = document.getElementById('categoria').value;
    
    if (descricao && valor && tipo && categoria) {
        const novaTransacao = { descricao, valor, tipo, categoria };
        transacoes.push(novaTransacao);
        
        salvarDados();
        renderizarUI();
        formTransacao.reset();
    }
}

// --- Funções de Relatórios ---
function renderizarFiltroCategorias() {
    const categoriasUnicas = [...new Set(transacoes.map(t => t.categoria))];
    filtroCategoriaSelect.innerHTML = '<option value="">Todas as Categorias</option>';
    categoriasUnicas.forEach(categoria => {
        const option = document.createElement('option');
        option.value = categoria;
        option.textContent = categoria;
        filtroCategoriaSelect.appendChild(option);
    });
}

function gerarRelatorio() {
    const categoriaSelecionada = filtroCategoriaSelect.value;
    const transacoesFiltradas = transacoes.filter(t => 
        !categoriaSelecionada || t.categoria === categoriaSelecionada
    );

    let htmlRelatorio = '<h4>Relatório Detalhado</h4>';
    if (transacoesFiltradas.length === 0) {
        htmlRelatorio += '<p>Nenhuma transação encontrada para esta categoria.</p>';
    } else {
        htmlRelatorio += '<ul>';
        transacoesFiltradas.forEach(t => {
            htmlRelatorio += `<li>${t.descricao} - ${formatarValor(t.valor)} (${t.tipo})</li>`;
        });
        htmlRelatorio += '</ul>';
    }
    relatorioContainer.innerHTML = htmlRelatorio;
}

// --- Funções da IA Assistente ---
function adicionarMensagem(texto, remetente) {
    const messageDiv = document.createElement('div');
    messageDiv.classList.add('message', `${remetente}-message`);
    messageDiv.innerHTML = `<p>${texto}</p>`;
    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function adicionarTransacaoViaIA(comando) {
    const regex = /(?:R\$)?\s*([\d\.,]+)\s*(?:de|para|em|por)?\s*(receita|despesa)?\s*(?:para|por|em|com)?\s*([\w\sçãéêôúíú]+)?/i;
    const match = comando.match(regex);

    if (match) {
        const valorTexto = match[1].replace(',', '.');
        const valor = parseFloat(valorTexto);
        let tipo = match[2] ? match[2].toLowerCase() : null;
        let categoria = match[3] ? match[3].trim() : "Sem Categoria";
        
        if (!tipo) {
            const comandoLower = comando.toLowerCase();
            if (comandoLower.includes('gastei') || comandoLower.includes('comprei') || comandoLower.includes('paguei')) {
                tipo = 'despesa';
            } else if (comandoLower.includes('recebi') || comandoLower.includes('ganhei')) {
                tipo = 'receita';
            } else {
                adicionarMensagem("Por favor, especifique se é uma 'receita' ou 'despesa'.", 'ia');
                return true;
            }
        }
        
        const descricao = comando.charAt(0).toUpperCase() + comando.slice(1);

        const novaTransacao = {
            descricao,
            valor,
            tipo,
            categoria: categoria.charAt(0).toUpperCase() + categoria.slice(1)
        };

        transacoes.push(novaTransacao);
        salvarDados();
        renderizarUI();
        adicionarMensagem(`Transação adicionada: ${novaTransacao.descricao}. Tipo: ${novaTransacao.tipo}. Valor: ${formatarValor(novaTransacao.valor)}.`, 'ia');
        return true;
    }
    return false;
}

function processarComandoIA(comando) {
    const comandoLimpo = comando.toLowerCase().trim();

    if (adicionarTransacaoViaIA(comandoLimpo)) {
        return;
    }

    if (comandoLimpo.includes('quanto gastei em') || comandoLimpo.includes('gastos com')) {
        const categoria = comandoLimpo.split('em ')[1] || comandoLimpo.split('com ')[1];
        const gastos = transacoes.filter(t => t.tipo === 'despesa' && t.categoria.toLowerCase() === categoria).reduce((acc, t) => acc + t.valor, 0);
        
        if (gastos > 0) {
            adicionarMensagem(`Você gastou ${formatarValor(gastos)} na categoria "${categoria}".`, 'ia');
        } else {
            adicionarMensagem(`Não encontrei gastos na categoria "${categoria}".`, 'ia');
        }
        return;
    }
    
    if (comandoLimpo.includes('meu saldo')) {
        const receita = transacoes.filter(t => t.tipo === 'receita').reduce((acc, t) => acc + t.valor, 0);
        const despesa = transacoes.filter(t => t.tipo === 'despesa').reduce((acc, t) => acc + t.valor, 0);
        adicionarMensagem(`Seu saldo atual é de ${formatarValor(receita - despesa)}.`, 'ia');
        return;
    }

    adicionarMensagem('Desculpe, não entendi. Tente um comando como: "50 de despesa para cinema".', 'ia');
}

function enviarComandoIA() {
    const textoUsuario = iaInput.value;
    if (textoUsuario.trim() === '') return;

    adicionarMensagem(textoUsuario, 'user');
    iaInput.value = '';

    setTimeout(() => {
        processarComandoIA(textoUsuario);
    }, 800);
}

// Nova função para limpar as transações com confirmação
function limparTransacoes() {
    const confirmacao = confirm("Tem certeza que deseja apagar todas as transações? Esta ação não pode ser desfeita.");
    if (confirmacao) {
        transacoes = [];
        salvarDados();
        renderizarUI();
        adicionarMensagem('Todas as transações foram apagadas com sucesso!', 'ia');
    }
}


// --- Eventos ---
navItems.forEach(item => {
    item.addEventListener('click', (e) => {
        e.preventDefault();
        navItems.forEach(nav => nav.classList.remove('active'));
        contentSections.forEach(section => section.classList.remove('active'));

        const targetId = e.target.getAttribute('href').substring(1);
        const targetSection = document.getElementById(targetId);

        e.target.classList.add('active');
        if (targetSection) {
            targetSection.classList.add('active');
        }
        
        if (targetId === 'relatorios') {
            renderizarFiltroCategorias();
        }
    });
});

formTransacao.addEventListener('submit', adicionarTransacaoManual);
gerarRelatorioBtn.addEventListener('click', gerarRelatorio);
iaSendBtn.addEventListener('click', enviarComandoIA);
iaInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        enviarComandoIA();
    }
});
limparTransacoesBtn.addEventListener('click', limparTransacoes);


document.addEventListener('DOMContentLoaded', renderizarUI);